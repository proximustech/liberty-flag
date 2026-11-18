jest.mock("../../values/middlewares", () => ({
  exposedMiddlewareTargets: {
    RoutesMiddleware: {
      feedRouter: jest.fn((routerData: any) => ({
        ...routerData,
        router: "final-router",
      })),
    },
  },
}));

jest.mock("../../routes/bucket_routes.ts", () =>
  jest.fn((router: any) => {
    router.bucketRoutesLoaded = true;
    return router;
  }),
);

jest.mock("../../routes/tag_routes.ts", () =>
  jest.fn((router: any) => {
    router.tagRoutesLoaded = true;
    return router;
  }),
);

jest.mock("../../routes/flag_routes.ts", () =>
  jest.fn((router: any) => {
    router.flagRoutesLoaded = true;
    return router;
  }),
);

jest.mock("../../routes/api_v1_routes.ts", () =>
  jest.fn((router: any) => {
    router.apiRoutesLoaded = true;
    return router;
  }),
);

import getRouter from "../../routes/_liberty_flag_routes";
import { exposedMiddlewareTargets } from "../../values/middlewares";

describe("_liberty_flag_routes", () => {
  it("loads every route module and feeds the router through middleware", () => {
    const appViewVars = { csrfToken: "token" };

    const result = getRouter(appViewVars);

    expect(result).toBe("final-router");
    const feedRouter = (exposedMiddlewareTargets as any).RoutesMiddleware
      .feedRouter;
    expect(feedRouter).toHaveBeenCalledTimes(1);
    const routerData = feedRouter.mock.calls[0][0];
    expect(routerData.prefix).toBe("liberty_flag");
    expect(routerData.appViewVars).toBe(appViewVars);
    expect(routerData.router.bucketRoutesLoaded).toBe(true);
    expect(routerData.router.tagRoutesLoaded).toBe(true);
    expect(routerData.router.flagRoutesLoaded).toBe(true);
    expect(routerData.router.apiRoutesLoaded).toBe(true);
  });

  it("creates the router under the liberty_flag prefix", () => {
    getRouter({});

    const feedRouter = (exposedMiddlewareTargets as any).RoutesMiddleware
      .feedRouter;
    const routerData = feedRouter.mock.calls[0][0];
    expect(routerData.router.opts.prefix).toBe("/liberty_flag");
  });
});
