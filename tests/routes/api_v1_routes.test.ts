jest.mock("../../factories/FlagServiceFactory", () => ({
  FlagServiceFactory: { create: jest.fn() },
}));

jest.mock("../../factories/DatePulseManagerServiceFactory", () => ({
  DataPulseManagerServiceFactory: { create: jest.fn() },
}));

jest.mock("../../../../factories/LoggerServiceFactory", () => ({
  LoggerServiceFactory: {
    create: jest.fn(() => ({
      warn: jest.fn(),
      error: jest.fn(),
      info: jest.fn(),
      debug: jest.fn(),
      trace: jest.fn(),
    })),
  },
}));

import { FlagServiceFactory } from "../../factories/FlagServiceFactory";
import { DataPulseManagerServiceFactory } from "../../factories/DatePulseManagerServiceFactory";
import {
  ExceptionInvalidObject,
  ExceptionNotAuthorized,
} from "../../../../types/exceptions";

const READ_TOKEN = "test-read-access-token";
const WRITE_TOKEN = "test-write-access-token";
const CONTEXT_KEY = "c".repeat(24);

const apiRoutes = require("../../routes/api_v1_routes");

const makeFlagService = () => ({
  getAllByContextUuid: jest.fn(),
  getByNameAndContextKey: jest.fn(),
  updateFlagsContextConfig: jest.fn(),
  dispose: jest.fn(),
});

const makeDataPulseManager = () => ({
  save: jest.fn(),
});

const makeRouter = () => {
  const handlers: any = {};
  const router: any = {
    post: jest.fn((path: string, ...routeHandlers: any[]) => {
      handlers[path] = routeHandlers[routeHandlers.length - 1];
      return router;
    }),
  };
  return { router, handlers };
};

const registerRoutes = () => {
  const { router, handlers } = makeRouter();
  apiRoutes(router, {}, "liberty_flag");
  return handlers;
};

const makeCtx = ({
  contentType = "application/json",
  headers = {},
  body = {},
}: {
  contentType?: string;
  headers?: any;
  body?: any;
} = {}) => ({
  get: jest.fn(() => contentType),
  headers,
  request: { body },
  status: 200,
  body: undefined as any,
});

const makeFlag = (contexts: any[], overrides: any = {}) => ({
  uuid: "f".repeat(24),
  name: "flag",
  contexts,
  ...overrides,
});

const makeContext = (
  bucketContextUuid: string,
  engine: string,
  engineParameters: any,
) => ({
  bucket_context_uuid: bucketContextUuid,
  engine,
  engine_parameters: engineParameters,
});

describe("api_v1_routes", () => {
  let flagService: ReturnType<typeof makeFlagService>;
  let dataPulseManager: ReturnType<typeof makeDataPulseManager>;

  beforeEach(() => {
    flagService = makeFlagService();
    dataPulseManager = makeDataPulseManager();
    (FlagServiceFactory.create as jest.Mock).mockReturnValue(flagService);
    (DataPulseManagerServiceFactory.create as jest.Mock).mockReturnValue(
      dataPulseManager,
    );
  });

  describe("POST /api/v1/get-flags-config", () => {
    it("registers the endpoint", () => {
      expect(registerRoutes()["/api/v1/get-flags-config"]).toBeInstanceOf(
        Function,
      );
    });

    it("rejects a non JSON content type", async () => {
      const ctx = makeCtx({ contentType: "text/plain" });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body).toEqual({
        status: "error",
        message: "Content-Type Header MUST be application/json",
      });
    });

    it("rejects an invalid access token", async () => {
      const ctx = makeCtx({ headers: { "x-access-token": "invalid" } });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(ctx.status).toBe(401);
      expect(ctx.body).toEqual({
        status: "error",
        message: "Invalid Access Token",
      });
    });

    it("rejects a missing context key", async () => {
      const ctx = makeCtx({ headers: { "x-access-token": READ_TOKEN } });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body).toEqual({
        status: "error",
        message: "No valid Context Key",
      });
    });

    it("returns the flags configured for the context", async () => {
      flagService.getAllByContextUuid.mockResolvedValue([
        makeFlag([
          makeContext(CONTEXT_KEY, "boolean", { boolean: { value: true } }),
          makeContext("other", "string", { string: { value: "ignored" } }),
        ]),
      ]);
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
      });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(flagService.getAllByContextUuid).toHaveBeenCalledWith(CONTEXT_KEY);
      expect(ctx.body).toEqual({
        status: "success",
        flags: [
          {
            name: "flag",
            configuration: {
              engine: "boolean",
              parameters: { value: true },
            },
          },
        ],
      });
      expect(flagService.dispose).toHaveBeenCalled();
    });

    it("stores the optional data pulse payload", async () => {
      flagService.getAllByContextUuid.mockResolvedValue([]);
      const dataPulse = { client_id: "client" };
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { "data-pulse": dataPulse },
      });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(dataPulseManager.save).toHaveBeenCalledWith(
        CONTEXT_KEY,
        dataPulse,
      );
    });

    it("returns 401 when the service is not authorized", async () => {
      flagService.getAllByContextUuid.mockRejectedValue(
        new ExceptionNotAuthorized("no"),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
      });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(ctx.status).toBe(401);
      expect(ctx.body.status).toBe("error");
    });

    it("returns 500 for unexpected errors", async () => {
      flagService.getAllByContextUuid.mockRejectedValue(new Error("boom"));
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
      });

      await registerRoutes()["/api/v1/get-flags-config"](ctx);

      expect(ctx.status).toBe(500);
      expect(ctx.body).toEqual({
        status: "error",
        message: "Internal server error",
      });
    });
  });

  describe("POST /api/v1/get-flag-value", () => {
    it("rejects a non JSON content type", async () => {
      const ctx = makeCtx({ contentType: "application/xml" });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe(
        "Content-Type Header MUST be application/json",
      );
    });

    it("rejects an invalid access token", async () => {
      const ctx = makeCtx({ headers: { "x-access-token": "invalid" } });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(401);
    });

    it("rejects missing context key or name", async () => {
      const ctx = makeCtx({
        headers: { "x-access-token": READ_TOKEN },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe("No valid Context Key and Name");
    });

    it("returns 400 when the flag is not found", async () => {
      flagService.getByNameAndContextKey.mockResolvedValue(
        makeFlag([], { uuid: "" }),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe("No valid Context Key and Name");
    });

    it.each([
      ["string", { string: { value: "bank" } }, "bank"],
      ["numeric", { numeric: { value: "10" } }, "10"],
      ["boolean", { boolean: { value: true } }, true],
    ])("returns the %s engine value", async (engine, parameters, expected) => {
      flagService.getByNameAndContextKey.mockResolvedValue(
        makeFlag([makeContext(CONTEXT_KEY, engine, parameters)]),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.body).toEqual({ status: "success", value: expected });
    });

    it("rejects multivariate engines", async () => {
      flagService.getByNameAndContextKey.mockResolvedValue(
        makeFlag([
          makeContext(CONTEXT_KEY, "boolean_conditioned_true", {
            boolean_conditioned_true: { conditions: [] },
          }),
        ]),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toContain(
        "Multivariable engines are NOT allowed",
      );
    });

    it("returns 404 when the flag has no context for the key", async () => {
      flagService.getByNameAndContextKey.mockResolvedValue(
        makeFlag([
          makeContext("other", "boolean", { boolean: { value: true } }),
        ]),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(404);
      expect(ctx.body.message).toBe(
        "No valid context found for the provided Context Key and Name",
      );
    });

    it("returns 401 when the service is not authorized", async () => {
      flagService.getByNameAndContextKey.mockRejectedValue(
        new ExceptionNotAuthorized("no"),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(401);
    });

    it("returns 500 for unexpected errors", async () => {
      flagService.getByNameAndContextKey.mockRejectedValue(new Error("boom"));
      const ctx = makeCtx({
        headers: {
          "x-access-token": READ_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { name: "flag" },
      });

      await registerRoutes()["/api/v1/get-flag-value"](ctx);

      expect(ctx.status).toBe(500);
    });
  });

  describe("POST /api/v1/set-flags-config", () => {
    it("rejects a non JSON content type", async () => {
      const ctx = makeCtx({ contentType: "text/plain" });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe(
        "Content-Type Header MUST be application/json",
      );
    });

    it("rejects the read token", async () => {
      const ctx = makeCtx({ headers: { "x-access-token": READ_TOKEN } });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(401);
    });

    it("rejects a missing context key", async () => {
      const ctx = makeCtx({ headers: { "x-access-token": WRITE_TOKEN } });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe("No valid Context Key");
    });

    it("rejects a missing flag definition", async () => {
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
      });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe("No valid Flag Definition");
    });

    it("returns success when the configuration was updated", async () => {
      flagService.updateFlagsContextConfig.mockResolvedValue(true);
      const flagsConfig = [{ flag_name: "flag", engine: "boolean" }];
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { "flags-config": flagsConfig },
      });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(flagService.updateFlagsContextConfig).toHaveBeenCalledWith(
        CONTEXT_KEY,
        flagsConfig,
      );
      expect(ctx.body).toEqual({ status: "success" });
    });

    it("returns 400 when no flag and context match", async () => {
      flagService.updateFlagsContextConfig.mockResolvedValue(false);
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { "flags-config": [{ flag_name: "flag" }] },
      });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.message).toBe("No match for flags and context storage");
    });

    it("returns 400 with validation messages for invalid objects", async () => {
      const messages = [{ field: "name", message: "invalid" }];
      flagService.updateFlagsContextConfig.mockRejectedValue(
        new ExceptionInvalidObject("invalid", messages),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { "flags-config": [{ flag_name: "flag" }] },
      });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body).toEqual({ status: "error", messages });
    });

    it("returns 401 when the service is not authorized", async () => {
      flagService.updateFlagsContextConfig.mockRejectedValue(
        new ExceptionNotAuthorized("no"),
      );
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { "flags-config": [{ flag_name: "flag" }] },
      });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(401);
    });

    it("returns 500 for unexpected errors", async () => {
      flagService.updateFlagsContextConfig.mockRejectedValue(new Error("boom"));
      const ctx = makeCtx({
        headers: {
          "x-access-token": WRITE_TOKEN,
          "x-context-key": CONTEXT_KEY,
        },
        body: { "flags-config": [{ flag_name: "flag" }] },
      });

      await registerRoutes()["/api/v1/set-flags-config"](ctx);

      expect(ctx.status).toBe(500);
      expect(ctx.body.message).toBe("Internal server error");
    });
  });
});
