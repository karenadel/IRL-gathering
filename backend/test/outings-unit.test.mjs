import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { Writable } from "node:stream";
import "dotenv/config";

const {
  createOutingInputFrom,
  discoveryQueryFrom,
  outingIdFrom,
  recommendationQueryFrom,
  updateOutingInputFrom,
} = await import("../dist/src/features/outings/outings.validation.js");
const { env } = await import("../dist/src/config/env.js");
const { cloudinary } = await import("../dist/src/config/cloudinary.js");
const { uploadOutingImage } = await import(
  "../dist/src/features/outings/outing-image.service.js"
);
const { AppError } = await import("../dist/src/shared/errors.js");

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
    category: "  Sports ",
    venueId: "5",
    minBudget: "10",
    maxBudget: "30.5",
    freeOnly: "false",
    audience: "female",
    availableOnly: "true",
    sort: "budget_asc",
    startDate: future(30),
    endDate: future(90),
  });
  assert.equal(filters.interestId, 2);
  assert.equal(filters.category, "Sports");
  assert.equal(filters.venueId, 5);
  assert.equal(filters.minBudget, 10);
  assert.equal(filters.maxBudget, 30.5);
  assert.equal(filters.freeOnly, false);
  assert.equal(filters.audience, "female");
  assert.equal(filters.availableOnly, true);
  assert.equal(filters.sort, "budget_asc");
  assert.equal(discoveryQueryFrom({}).sort, "soonest");
  assert.throws(() => discoveryQueryFrom({ interestId: "0" }));
  assert.throws(() => discoveryQueryFrom({ venueId: "0" }));
  assert.throws(() => discoveryQueryFrom({ minBudget: "-1" }));
  assert.throws(() => discoveryQueryFrom({ minBudget: "40", maxBudget: "20" }));
  assert.throws(() => discoveryQueryFrom({ maxBudget: "invalid" }));
  assert.throws(() => discoveryQueryFrom({ maxBudget: "-1" }));
  assert.throws(() => discoveryQueryFrom({ freeOnly: "yes" }));
  assert.throws(() => discoveryQueryFrom({ availableOnly: "nope" }));
  assert.throws(() => discoveryQueryFrom({ audience: "everyone" }));
  assert.throws(() => discoveryQueryFrom({ sort: "popular" }));
  assert.throws(() =>
    discoveryQueryFrom({ startDate: future(90), endDate: future(30) }),
  );
});

test("uploadOutingImage fails with 503 IMAGE_STORAGE_UNAVAILABLE when Cloudinary is not configured", async () => {
  const original = { ...env.cloudinary };
  env.cloudinary.cloudName = "";
  env.cloudinary.apiKey = "";
  env.cloudinary.apiSecret = "";

  try {
    await assert.rejects(
      () => uploadOutingImage(Buffer.from("fake-image")),
      (error) =>
        error instanceof AppError &&
        error.status === 503 &&
        error.code === "IMAGE_STORAGE_UNAVAILABLE",
    );
  } finally {
    Object.assign(env.cloudinary, original);
  }
});

test("uploadOutingImage streams image buffer and returns secure_url when configured", async () => {
  const original = { ...env.cloudinary };
  env.cloudinary.cloudName = "unit-test-cloud";
  env.cloudinary.apiKey = "unit-test-key";
  env.cloudinary.apiSecret = "unit-test-secret";

  let receivedOptions = null;
  const receivedChunks = [];

  mock.method(
    cloudinary.uploader,
    "upload_stream",
    (options, callback) => {
      receivedOptions = options;
      return new Writable({
        write(chunk, _encoding, next) {
          receivedChunks.push(Buffer.from(chunk));
          next();
        },
        final(done) {
          callback(null, {
            secure_url:
              "https://res.cloudinary.com/unit-test-cloud/image/upload/v1/irl-gathering/outings/test.png",
          });
          done();
        },
      });
    },
  );

  try {
    const url = await uploadOutingImage(Buffer.from("png-bytes"));
    assert.equal(
      url,
      "https://res.cloudinary.com/unit-test-cloud/image/upload/v1/irl-gathering/outings/test.png",
    );
    assert.deepEqual(receivedOptions, {
      folder: "irl-gathering/outings",
      resource_type: "image",
    });
    assert.equal(Buffer.concat(receivedChunks).toString("utf8"), "png-bytes");
  } finally {
    mock.restoreAll();
    Object.assign(env.cloudinary, original);
  }
});

test("uploadOutingImage rejects when Cloudinary returns an error or misses secure_url", async () => {
  const original = { ...env.cloudinary };
  env.cloudinary.cloudName = "unit-test-cloud";
  env.cloudinary.apiKey = "unit-test-key";
  env.cloudinary.apiSecret = "unit-test-secret";

  mock.method(
    cloudinary.uploader,
    "upload_stream",
    (_options, callback) =>
      new Writable({
        write(_chunk, _encoding, next) {
          next();
        },
        final(done) {
          callback(null, {});
          done();
        },
      }),
  );

  try {
    await assert.rejects(
      () => uploadOutingImage(Buffer.from("png-bytes")),
      /Cloudinary upload failed/,
    );
  } finally {
    mock.restoreAll();
    Object.assign(env.cloudinary, original);
  }
});
