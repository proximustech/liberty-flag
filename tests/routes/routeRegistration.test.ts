jest.mock("../../../../factories/LoggerServiceFactory", () => ({
  LoggerServiceFactory: {
    create: jest.fn(() => ({
      warn: jest.fn(),
      error: jest.fn(),
      info: jest.fn(),
      debug: jest.fn(),
    })),
  },
}));

jest.mock("../../values/middlewares", () => ({
  exposedMiddlewareTargets: {
    BucketServiceCrudMiddleware: {
      beforeFormShow: jest.fn((value: any) => value),
      beforeContextFormShow: jest.fn((value: any) => value),
      beforeCreate: jest.fn((value: any) => value),
      beforeUpdate: jest.fn((value: any) => value),
      beforeDelete: jest.fn((value: any) => value),
    },
    FlagServiceCrudMiddleware: {
      beforeFormShow: jest.fn((value: any) => value),
      beforeCreate: jest.fn((value: any) => value),
      beforeUpdate: jest.fn((value: any) => value),
      beforeDelete: jest.fn((value: any) => value),
    },
    BucketServiceFilterMiddleware: {
      setFilter: jest.fn((value: any) => value),
    },
    FlagServiceFilterMiddleware: {
      setFilter: jest.fn((value: any) => value),
    },
  },
}));

import { ExceptionSessionInvalid } from "../../../../types/exceptions";

const bucketRoutes = require("../../routes/bucket_routes");
const flagRoutes = require("../../routes/flag_routes");
const tagRoutes = require("../../routes/tag_routes");

const makeRouter = () => {
  const routes: any[] = [];
  const router: any = {};
  for (const method of ["get", "post", "put", "delete", "patch"]) {
    router[method] = jest.fn((path: string, ...handlers: any[]) => {
      routes.push({
        method,
        path,
        handler: handlers[handlers.length - 1],
      });
      return router;
    });
  }
  return { router, routes };
};

const register = (routeModule: any) => {
  const { router, routes } = makeRouter();
  routeModule(router, { csrfToken: "token" }, "liberty_flag");
  return routes;
};

const expectations = [
  {
    name: "bucket_routes",
    module: bucketRoutes,
    routes: [
      ["get", "/buckets"],
      ["get", "/bucket_form"],
      ["post", "/bucket"],
      ["get", "/context_form"],
      ["delete", "/bucket"],
      ["get", "/contexts"],
      ["get", "/context"],
      ["get", "/context_stats"],
      ["get", "/context_data_pulse_stats"],
    ],
  },
  {
    name: "flag_routes",
    module: flagRoutes,
    routes: [
      ["get", "/flags"],
      ["get", "/flag_form"],
      ["post", "/flag"],
      ["delete", "/flag"],
    ],
  },
  {
    name: "tag_routes",
    module: tagRoutes,
    routes: [
      ["get", "/tags"],
      ["get", "/tag_form"],
      ["post", "/tag"],
      ["delete", "/tag"],
    ],
  },
];

describe.each(expectations)("$name", ({ module, routes }) => {
  it("registers every expected route", () => {
    const registered = register(module);

    expect(registered.map((route: any) => [route.method, route.path])).toEqual(
      routes,
    );
  });

  it("rejects every handler when there is no session user", async () => {
    const registered = register(module);

    for (const route of registered) {
      await expect(route.handler({})).rejects.toBeInstanceOf(
        ExceptionSessionInvalid,
      );
    }
  });
});
