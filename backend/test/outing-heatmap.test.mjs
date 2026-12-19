import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";

const { egyptAreaFor, aggregateOutingAreas } = await import(
  "../dist/src/features/outings/outing-heatmap.service.js"
);
const { outingOpenApiPaths } = await import("../dist/src/features/outings/openapi.js");

test("maps only recognizable Egyptian venue areas", () => {
  assert.equal(egyptAreaFor("Zamalek")?.id, "zamalek");
  assert.equal(egyptAreaFor("Maadi")?.id, "maadi");
  assert.equal(egyptAreaFor("Garden City")?.id, "garden-city");
  assert.equal(egyptAreaFor("المنيل")?.id, "manial");
  assert.equal(egyptAreaFor("El Rehab, New Cairo")?.id, "rehab");
  assert.equal(egyptAreaFor("Cairo University, Giza")?.id, "giza-campus");
  assert.equal(egyptAreaFor("الجيزة")?.id, "giza");
  assert.equal(egyptAreaFor("Alexandria")?.id, "alexandria");
  assert.equal(egyptAreaFor(null), null);
  assert.equal(egyptAreaFor("Unknown neighborhood"), null);
});

test("heatmap aggregates counts and leaves unknown areas unmapped", () => {
  const result = aggregateOutingAreas([
      { venueId: 1, _count: { _all: 3 } },
      { venueId: 2, _count: { _all: 1 } },
      { venueId: 3, _count: { _all: 2 } },
    ], [
    { venueId: 1, generalArea: "Zamalek" },
    { venueId: 2, generalArea: "Giza" },
    { venueId: 3, generalArea: null },
  ]);
  assert.deepEqual(result.areas.map(({ id, count }) => [id, count]), [
    ["zamalek", 3], ["giza", 1],
  ]);
  assert.equal(result.mappedCount, 4);
  assert.equal(result.unmappedCount, 2);
  assert.ok(outingOpenApiPaths["/api/outings/public/heatmap"].get);
});
