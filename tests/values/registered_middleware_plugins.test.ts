import { registeredPlugins } from "../../values/registered_middleware_plugins";

describe("registeredPlugins", () => {
  it("registers the middleware injectors from the permissions plugin", () => {
    expect(registeredPlugins).toEqual({
      RoutesMiddleware: [
        "../../_lf_permissions/services/RoutesMiddlewareInjector",
      ],
      BucketServiceCrudMiddleware: [
        "../../_lf_permissions/services/BucketServiceCrudMiddlewareInjector",
      ],
      FlagServiceCrudMiddleware: [
        "../../_lf_permissions/services/FlagServiceCrudMiddlewareInjector",
      ],
      BucketServiceFilterMiddleware: [
        "../../_lf_permissions/services/BucketServiceFilterMiddlewareInjector",
      ],
      FlagServiceFilterMiddleware: [
        "../../_lf_permissions/services/FlagServiceFilterMiddlewareInjector",
      ],
    });
  });
});
