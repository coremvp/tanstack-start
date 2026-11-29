import { describe, expect, test } from "bun:test";
import { resolveCountryLocation } from "../lib/country-locations";

describe("automatic country location resolution", () => {
  test("resolves codes and existing report names to the same country anchor", () => {
    const location = resolveCountryLocation("PH");
    expect(location?.code).toBe("PH");
    expect(resolveCountryLocation(" Philippines ")).toEqual(location);
    expect(resolveCountryLocation("ph")).toEqual(location);
    expect(location?.latitude).toBeGreaterThanOrEqual(-90);
    expect(location?.latitude).toBeLessThanOrEqual(90);
    expect(location?.longitude).toBeGreaterThanOrEqual(-180);
    expect(location?.longitude).toBeLessThanOrEqual(180);
    // A country outside the demo fixture must resolve without caller coordinates.
    expect(resolveCountryLocation("Japan")).toEqual(
      resolveCountryLocation("JP"),
    );
    expect(resolveCountryLocation("JP")?.code).toBe("JP");
  });

  test("supports UK input without treating it as a separate country", () => {
    expect(resolveCountryLocation("uk")?.code).toBe("GB");
    expect(resolveCountryLocation("United Kingdom")).toEqual(
      resolveCountryLocation("GB"),
    );
  });

  test("anchors Spain on its mainland rather than the Canary Islands", () => {
    const location = resolveCountryLocation("ES");
    expect(location?.code).toBe("ES");
    expect(location?.name).toBe("Spain");
    expect(resolveCountryLocation("Spain")).toEqual(location);
    // Mainland Spain, excluding the duplicate Canarias source row.
    expect(location?.latitude).toBeGreaterThan(35);
    expect(location?.latitude).toBeLessThan(45);
    expect(location?.longitude).toBeGreaterThan(-10);
    expect(location?.longitude).toBeLessThan(5);
  });

  test("anchors French Southern Territories in its southern island group", () => {
    const location = resolveCountryLocation("TF");
    expect(location?.code).toBe("TF");
    expect(location?.name).toBe("French Southern Territories");
    expect(resolveCountryLocation("French Southern Territories")).toEqual(
      location,
    );
    // Kerguelen, excluding the duplicate tropical island source rows.
    expect(location?.latitude).toBeGreaterThan(-55);
    expect(location?.latitude).toBeLessThan(-45);
    expect(location?.longitude).toBeGreaterThan(60);
    expect(location?.longitude).toBeLessThan(80);
  });

  test("represents the Caribbean Netherlands group with its Bonaire anchor", () => {
    const location = resolveCountryLocation("BQ");
    expect(location?.code).toBe("BQ");
    expect(location?.name).toBe("Caribbean Netherlands");
    expect(resolveCountryLocation("Caribbean Netherlands")).toEqual(location);
    expect(resolveCountryLocation("Bonaire, Sint Eustatius and Saba")).toEqual(
      location,
    );
    // Bonaire, excluding the duplicate Saba and Saint Eustatius source rows.
    expect(location?.latitude).toBeGreaterThan(10);
    expect(location?.latitude).toBeLessThan(14);
    expect(location?.longitude).toBeGreaterThan(-70);
    expect(location?.longitude).toBeLessThan(-66);
  });

  test("leaves constituent island names unmapped instead of using country anchors", () => {
    for (const country of [
      "Canarias",
      "Canary Islands",
      "Juan De Nova Island",
      "Glorioso Islands",
      "Bonaire",
      "Saba",
      "Saint Eustatius",
      "Sint Eustatius",
    ]) {
      expect(resolveCountryLocation(country)).toBeUndefined();
    }
  });

  test("leaves unknown inputs unmapped instead of inventing a location", () => {
    for (const country of ["", "unknown", "ZZ", "somewhere"]) {
      expect(resolveCountryLocation(country)).toBeUndefined();
    }
  });
});
