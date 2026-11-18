import { BucketServiceCrudMiddleware } from "../../services/BucketServiceCrudMiddleware";
import { FlagServiceCrudMiddleware } from "../../services/FlagServiceCrudMiddleware";
import { BucketServiceFilterMiddleware } from "../../services/BucketServiceFilterMiddleware";
import { FlagServiceFilterMiddleware } from "../../services/FlagServiceFilterMiddleware";

describe("BucketServiceCrudMiddleware", () => {
  const middleware = new BucketServiceCrudMiddleware();

  it("returns the bucket unchanged for every hook", () => {
    const bucket = { name: "bucket" } as any;

    expect(middleware.beforeFormShow(bucket)).toBe(bucket);
    expect(middleware.beforeContextFormShow(bucket)).toBe(bucket);
    expect(middleware.beforeCreate(bucket)).toBe(bucket);
    expect(middleware.beforeUpdate(bucket)).toBe(bucket);
  });

  it("returns the uuid when deleting", () => {
    expect(middleware.beforeDelete("uuid")).toBe("uuid");
  });
});

describe("FlagServiceCrudMiddleware", () => {
  const middleware = new FlagServiceCrudMiddleware();

  it("returns the flag unchanged for every hook", () => {
    const flag = { name: "flag" } as any;

    expect(middleware.beforeFormShow(flag)).toBe(flag);
    expect(middleware.beforeCreate(flag)).toBe(flag);
    expect(middleware.beforeUpdate(flag)).toBe(flag);
  });

  it("returns the uuid when deleting", () => {
    expect(middleware.beforeDelete("uuid")).toBe("uuid");
  });
});

describe("Filter middlewares", () => {
  it("BucketServiceFilterMiddleware returns the filter data", () => {
    const filter = { filter: { name: "bucket" } };

    expect(new BucketServiceFilterMiddleware().setFilter(filter)).toBe(filter);
  });

  it("FlagServiceFilterMiddleware returns the filter data", () => {
    const filter = { filter: { name: "flag" } };

    expect(new FlagServiceFilterMiddleware().setFilter(filter)).toBe(filter);
  });
});
