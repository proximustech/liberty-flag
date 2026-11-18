import { RoutesMiddleware } from "../../services/RoutesMiddleware";

describe("RoutesMiddleware", () => {
  it("returns the router data unchanged", () => {
    const middleware = new RoutesMiddleware();
    const routerData = { router: {}, prefix: "liberty_flag" };

    expect(middleware.feedRouter(routerData)).toBe(routerData);
  });
});
