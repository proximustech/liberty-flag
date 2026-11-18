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

jest.mock("../../factories/BucketServiceFactory", () => ({
  BucketServiceFactory: { create: jest.fn() },
}));

jest.mock("../../factories/FlagServiceFactory", () => ({
  FlagServiceFactory: { create: jest.fn() },
}));

jest.mock("../../factories/TagServiceFactory", () => ({
  TagServiceFactory: { create: jest.fn() },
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

import { BucketServiceFactory } from "../../factories/BucketServiceFactory";
import { FlagServiceFactory } from "../../factories/FlagServiceFactory";
import { TagServiceFactory } from "../../factories/TagServiceFactory";
import {
  ExceptionInvalidObject,
  ExceptionNotAuthorized,
  ExceptionRecordAlreadyExists,
} from "../../../../types/exceptions";

const bucketRoutes = require("../../routes/bucket_routes");
const flagRoutes = require("../../routes/flag_routes");
const tagRoutes = require("../../routes/tag_routes");

const CSRF_TOKEN = "csrf-token";
const UUID = "a".repeat(24);

const makeRouter = () => {
  const routes: any[] = [];
  const router: any = {};
  for (const method of ["get", "post", "put", "delete", "patch"]) {
    router[method] = jest.fn((path: string, ...handlers: any[]) => {
      routes.push({ method, path, handler: handlers[handlers.length - 1] });
      return router;
    });
  }
  return { router, routes };
};

const registeredRoutes = (() => {
  const result: any = {};
  for (const [name, routeModule] of [
    ["bucket", bucketRoutes],
    ["flag", flagRoutes],
    ["tag", tagRoutes],
  ] as any[]) {
    const { router, routes } = makeRouter();
    routeModule(router, {}, "liberty_flag");
    result[name] = routes;
  }
  return result;
})();

const handlerFor = (moduleName: string, method: string, path: string) => {
  const route = registeredRoutes[moduleName].find(
    (current: any) => current.method === method && current.path === path,
  );
  if (!route) throw new Error("Route not found: " + method + " " + path);
  return route.handler;
};

const makeCtx = ({
  body = {},
  query = {},
  csrfToken = CSRF_TOKEN,
}: {
  body?: any;
  query?: any;
  csrfToken?: string;
} = {}) => ({
  session: {
    passport: { user: { uuid: "user-uuid", role_uuid: "role-uuid" } },
  },
  authorizer: {
    getRoleAndSubjectPermissions: jest.fn().mockResolvedValue([]),
  },
  request: { body, query },
  cookies: { get: jest.fn(() => csrfToken) },
  status: 200,
  body: undefined as any,
  render: jest.fn((view: string) => "rendered:" + view),
});

const postBody = (entity: any, csrfToken = CSRF_TOKEN) => ({
  csrfToken,
  json: JSON.stringify(entity),
});

const makeCrudService = () => ({
  create: jest.fn(),
  updateOne: jest.fn(),
  deleteByUuId: jest.fn(),
  dispose: jest.fn(),
});

describe.each([
  {
    name: "bucket",
    path: "/bucket",
    factory: BucketServiceFactory,
  },
  {
    name: "flag",
    path: "/flag",
    factory: FlagServiceFactory,
  },
  {
    name: "tag",
    path: "/tag",
    factory: TagServiceFactory,
  },
])("$name CRUD routes", ({ name, path, factory }) => {
  let service: ReturnType<typeof makeCrudService>;

  beforeEach(() => {
    service = makeCrudService();
    (factory.create as jest.Mock).mockReturnValue(service);
  });

  it("creates a new entity", async () => {
    service.create.mockResolvedValue(UUID);
    const ctx = makeCtx({
      body: postBody({ uuid: "", name: "name" }),
    });

    await handlerFor(name, "post", path)(ctx);

    expect(service.create).toHaveBeenCalledWith({ uuid: "", name: "name" });
    expect(ctx.body).toEqual({ status: "success" });
    expect(service.dispose).toHaveBeenCalled();
  });

  it("updates an existing entity", async () => {
    service.updateOne.mockResolvedValue(true);
    const ctx = makeCtx({
      body: postBody({ uuid: UUID, name: "name" }),
    });

    await handlerFor(name, "post", path)(ctx);

    expect(service.updateOne).toHaveBeenCalledWith({
      uuid: UUID,
      name: "name",
    });
    expect(ctx.body).toEqual({ status: "success" });
  });

  it("returns 500 when the repository reports 'false'", async () => {
    service.create.mockResolvedValue("false");
    const ctx = makeCtx({ body: postBody({ uuid: "" }) });

    await handlerFor(name, "post", path)(ctx);

    expect(ctx.status).toBe(500);
    expect(ctx.body.messages[0].message).toBe("Data Unexpected Error");
  });

  it("returns 500 when the update fails", async () => {
    service.updateOne.mockResolvedValue(false);
    const ctx = makeCtx({ body: postBody({ uuid: UUID }) });

    await handlerFor(name, "post", path)(ctx);

    expect(ctx.status).toBe(500);
  });

  it("rejects a mismatched csrf token", async () => {
    const ctx = makeCtx({
      body: postBody({ uuid: "" }, "wrong-token"),
      csrfToken: CSRF_TOKEN,
    });

    await handlerFor(name, "post", path)(ctx);

    expect(ctx.status).toBe(401);
    expect(ctx.body.messages[0].message).toBe("Operation NOT Allowed");
    expect(service.create).not.toHaveBeenCalled();
  });

  it("returns 401 when the service is not authorized", async () => {
    service.create.mockRejectedValue(new ExceptionNotAuthorized("no"));
    const ctx = makeCtx({ body: postBody({ uuid: "" }) });

    await handlerFor(name, "post", path)(ctx);

    expect(ctx.status).toBe(401);
  });

  it("returns 409 for duplicated names", async () => {
    service.create.mockRejectedValue(new ExceptionRecordAlreadyExists("dup"));
    const ctx = makeCtx({ body: postBody({ uuid: "" }) });

    await handlerFor(name, "post", path)(ctx);

    expect(ctx.status).toBe(409);
  });

  it("returns 400 for invalid objects", async () => {
    const messages = [{ field: "name", message: "invalid" }];
    service.create.mockRejectedValue(
      new ExceptionInvalidObject("invalid", messages),
    );
    const ctx = makeCtx({ body: postBody({ uuid: "" }) });

    await handlerFor(name, "post", path)(ctx);

    expect(ctx.status).toBe(400);
    expect(ctx.body).toEqual({ status: "error", messages });
  });

  it("deletes an entity", async () => {
    service.deleteByUuId.mockResolvedValue(true);
    const ctx = makeCtx({ query: { csrfToken: CSRF_TOKEN, uuid: UUID } });

    await handlerFor(name, "delete", path)(ctx);

    expect(service.deleteByUuId).toHaveBeenCalledWith(UUID);
    expect(ctx.body).toEqual({ status: "success" });
  });

  it("returns 500 when deletion fails", async () => {
    service.deleteByUuId.mockResolvedValue(false);
    const ctx = makeCtx({ query: { csrfToken: CSRF_TOKEN, uuid: UUID } });

    await handlerFor(name, "delete", path)(ctx);

    expect(ctx.status).toBe(500);
  });

  it("returns 400 when the uuid is missing", async () => {
    const ctx = makeCtx({ query: { csrfToken: CSRF_TOKEN } });

    await handlerFor(name, "delete", path)(ctx);

    expect(ctx.status).toBe(400);
    expect(ctx.body.message).toBe("Invalid Uuid");
  });

  it("rejects a delete with a mismatched csrf token", async () => {
    const ctx = makeCtx({
      query: { csrfToken: "wrong", uuid: UUID },
    });

    await handlerFor(name, "delete", path)(ctx);

    expect(ctx.status).toBe(401);
    expect(service.deleteByUuId).not.toHaveBeenCalled();
  });

  it("returns 401 when delete is not authorized", async () => {
    service.deleteByUuId.mockRejectedValue(new ExceptionNotAuthorized("no"));
    const ctx = makeCtx({ query: { csrfToken: CSRF_TOKEN, uuid: UUID } });

    await handlerFor(name, "delete", path)(ctx);

    expect(ctx.status).toBe(401);
  });
});
