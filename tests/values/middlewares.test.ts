import { exposedMiddlewareTargets } from "../../values/middlewares";
import { RoutesMiddleware } from "../../services/RoutesMiddleware";
import { BucketServiceCrudMiddleware } from "../../services/BucketServiceCrudMiddleware";
import { FlagServiceCrudMiddleware } from "../../services/FlagServiceCrudMiddleware";
import { BucketServiceFilterMiddleware } from "../../services/BucketServiceFilterMiddleware";
import { FlagServiceFilterMiddleware } from "../../services/FlagServiceFilterMiddleware";

describe("exposedMiddlewareTargets", () => {
  it("exposes one target per middleware service", () => {
    expect(Object.keys(exposedMiddlewareTargets).sort()).toEqual(
      [
        "RoutesMiddleware",
        "BucketServiceCrudMiddleware",
        "FlagServiceCrudMiddleware",
        "BucketServiceFilterMiddleware",
        "FlagServiceFilterMiddleware",
      ].sort(),
    );
  });

  it("creates an instance of each middleware class", () => {
    expect(exposedMiddlewareTargets.RoutesMiddleware).toBeInstanceOf(
      RoutesMiddleware,
    );
    expect(exposedMiddlewareTargets.BucketServiceCrudMiddleware).toBeInstanceOf(
      BucketServiceCrudMiddleware,
    );
    expect(exposedMiddlewareTargets.FlagServiceCrudMiddleware).toBeInstanceOf(
      FlagServiceCrudMiddleware,
    );
    expect(
      exposedMiddlewareTargets.BucketServiceFilterMiddleware,
    ).toBeInstanceOf(BucketServiceFilterMiddleware);
    expect(exposedMiddlewareTargets.FlagServiceFilterMiddleware).toBeInstanceOf(
      FlagServiceFilterMiddleware,
    );
  });
});
