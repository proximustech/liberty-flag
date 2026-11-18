import { DataPulseManagerInternal } from "../../services/DataPulseManagerInternalService";

describe("DataPulseManagerInternal", () => {
  let manager: DataPulseManagerInternal;

  beforeEach(() => {
    DataPulseManagerInternal.dataPulseDataMap.clear();
    manager = new DataPulseManagerInternal();
  });

  afterEach(() => {
    DataPulseManagerInternal.dataPulseDataMap.clear();
  });

  it("saves the first value under a key", () => {
    expect(manager.save("key", { value: 1 })).toBe(true);

    expect(DataPulseManagerInternal.dataPulseDataMap.get("key")).toEqual([
      { value: 1 },
    ]);
  });

  it("appends values to an existing key", () => {
    manager.save("key", { value: 1 });
    manager.save("key", { value: 2 });

    expect(DataPulseManagerInternal.dataPulseDataMap.get("key")).toEqual([
      { value: 1 },
      { value: 2 },
    ]);
  });

  it("keeps at most 100 values per key", () => {
    for (let index = 0; index < 101; index++) {
      manager.save("key", { value: index });
    }

    const values = DataPulseManagerInternal.dataPulseDataMap.get(
      "key",
    ) as any[];

    expect(values).toHaveLength(100);
    expect(values[0]).toEqual({ value: 1 });
    expect(values[99]).toEqual({ value: 100 });
  });

  it("returns saved values for an existing key", () => {
    manager.save("key", { value: 1 });

    expect(manager.getFromDateRange("key", new Date(0), new Date(1))).toEqual([
      { value: 1 },
    ]);
  });

  it("returns an empty array for an unknown key", () => {
    expect(
      manager.getFromDateRange("missing", new Date(0), new Date(1)),
    ).toEqual([]);
  });

  it("leaves the filter based methods unimplemented", () => {
    expect(() =>
      manager.getFromDateRangeAndFilter("key", new Date(0), new Date(1), {}),
    ).toThrow("Method not implemented.");
    expect(() => manager.getFromFilter("key", {})).toThrow(
      "Method not implemented.",
    );
  });
});
