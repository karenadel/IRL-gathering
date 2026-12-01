import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";

const {
  createOutingInputFrom,
  discoveryQueryFrom,
  outingIdFrom,
  recommendationQueryFrom,
  updateOutingInputFrom,
} = await import("../dist/src/features/outings/outings.validation.js");

const future = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();

function validCreate(overrides = {}) {
  return {
    title: "Museum afternoon",
    description: "Explore the new exhibition together",
    interestId: 1,
    venueId: 2,
    startAt: future(60),
    endAt: future(120),
    capacity: 8,
    budgetPerPerson: 25,
    audienceGender: "all",
    minAcademicYear: 1,
    maxAcademicYear: 4,
    ...overrides,
  };
}

test("outing IDs accept positive integers and reject other values", () => {
  assert.equal(outingIdFrom(7), 7);
  assert.equal(outingIdFrom("42"), 42);
  for (const value of [0, -1, 1.5, true, [1], "invalid"]) {
    assert.throws(() => outingIdFrom(value));
  }
});

test("complete create input is parsed", () => {
  const input = createOutingInputFrom(validCreate());
  assert.equal(input.title, "Museum afternoon");
  assert.equal(input.interestId, 1);
  assert.equal(input.venueId, 2);
  assert.equal(input.capacity, 8);
  assert.ok(input.startAt instanceof Date);
});

test("create requires title and description", () => {
  assert.throws(() => createOutingInputFrom(validCreate({ title: undefined })));
  assert.throws(() =>
    createOutingInputFrom(validCreate({ description: undefined })),
  );
});

test("create positive integer fields reject booleans, zero and decimals", () => {
  for (const field of ["interestId", "venueId", "capacity"]) {
    for (const value of [true, 0, 1.5]) {
      assert.throws(() => createOutingInputFrom(validCreate({ [field]: value })));
    }
  }
});

test("create budget accepts supported numbers and null values", () => {
  assert.equal(createOutingInputFrom(validCreate({ budgetPerPerson: 0 })).budgetPerPerson, 0);
  assert.equal(createOutingInputFrom(validCreate({ budgetPerPerson: 12.5 })).budgetPerPerson, 12.5);
  assert.equal(createOutingInputFrom(validCreate({ budgetPerPerson: "18.75" })).budgetPerPerson, 18.75);
  assert.equal(createOutingInputFrom(validCreate({ budgetPerPerson: null })).budgetPerPerson, null);
  assert.equal(createOutingInputFrom(validCreate({ budgetPerPerson: "" })).budgetPerPerson, null);
});

test("create budget rejects invalid values", () => {
  for (const value of [-1, true, {}, [], "not-a-number"]) {
    assert.throws(() =>
      createOutingInputFrom(validCreate({ budgetPerPerson: value })),
    );
  }
});

test("create validates dates and their ordering", () => {
  assert.throws(() => createOutingInputFrom(validCreate({ startAt: "invalid" })));
  assert.throws(() => createOutingInputFrom(validCreate({ endAt: "invalid" })));
  assert.throws(() =>
    createOutingInputFrom(
      validCreate({ startAt: new Date(Date.now() - 60_000).toISOString() }),
    ),
  );
  assert.throws(() =>
    createOutingInputFrom(validCreate({ startAt: future(120), endAt: future(60) })),
  );
});

test("audience gender accepts only all, female and male", () => {
  for (const audienceGender of ["all", "female", "male"]) {
    assert.equal(
      createOutingInputFrom(validCreate({ audienceGender })).audienceGender,
      audienceGender,
    );
  }
  assert.throws(() =>
    createOutingInputFrom(validCreate({ audienceGender: "everyone" })),
  );
});

test("academic-year limits must form a valid pair", () => {
  assert.doesNotThrow(() =>
    createOutingInputFrom(
      validCreate({ minAcademicYear: null, maxAcademicYear: null }),
    ),
  );
  assert.throws(() =>
    createOutingInputFrom(
      validCreate({ minAcademicYear: 1, maxAcademicYear: null }),
    ),
  );
  assert.throws(() =>
    createOutingInputFrom(
      validCreate({ minAcademicYear: 4, maxAcademicYear: 2 }),
    ),
  );
});

test("update accepts partial changes and rejects empty or unknown changes", () => {
  assert.deepEqual(updateOutingInputFrom({ title: "Updated title" }), {
    title: "Updated title",
  });
  assert.equal(updateOutingInputFrom({ budgetPerPerson: "9.5" }).budgetPerPerson, 9.5);
  assert.throws(() => updateOutingInputFrom({}));
  assert.throws(() => updateOutingInputFrom({ status: "cancelled" }));
});

test("update image URL accepts HTTP, HTTPS and null only", () => {
  assert.equal(
    updateOutingInputFrom({ imageUrl: "http://example.test/image.jpg" }).imageUrl,
    "http://example.test/image.jpg",
  );
  assert.equal(
    updateOutingInputFrom({ imageUrl: "https://example.test/image.webp" }).imageUrl,
    "https://example.test/image.webp",
  );
  assert.equal(updateOutingInputFrom({ imageUrl: null }).imageUrl, null);
  assert.throws(() => updateOutingInputFrom({ imageUrl: "ftp://example.test/a" }));
  assert.throws(() => updateOutingInputFrom({ imageUrl: "not-a-url" }));
});

test("discovery and recommendation pages must be positive integers", () => {
  assert.equal(discoveryQueryFrom({}).page, 1);
  assert.equal(discoveryQueryFrom({ page: "2" }).page, 2);
  assert.equal(recommendationQueryFrom({}).page, 1);
  assert.equal(recommendationQueryFrom({ page: "3" }).page, 3);
  for (const value of [0, -1, 1.5, "invalid"]) {
    assert.throws(() => discoveryQueryFrom({ page: value }));
    assert.throws(() => recommendationQueryFrom({ page: value }));
  }
});

test("discovery validates interest, budget and date filters", () => {
  const filters = discoveryQueryFrom({
    interestId: "2",
    maxBudget: "30.5",
    startDate: future(30),
    endDate: future(90),
  });
  assert.equal(filters.interestId, 2);
  assert.equal(filters.maxBudget, 30.5);
  assert.throws(() => discoveryQueryFrom({ interestId: "0" }));
  assert.throws(() => discoveryQueryFrom({ maxBudget: "invalid" }));
  assert.throws(() => discoveryQueryFrom({ maxBudget: "-1" }));
  assert.throws(() =>
    discoveryQueryFrom({ startDate: future(90), endDate: future(30) }),
  );
});
