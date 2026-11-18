import ModuleMenu from "../../services/module_menu";
import Permissions from "../../services/permissions";
import { LibertyFlag_permissionsSchema } from "../../values/PermissionsSchema";
import { dynamicViewsDefinition } from "../../values/dynamic_views";
import { DynamicViews } from "../../../../services/dynamic_views_service";

describe("module_menu dynamic view", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("loads the plugin menu content and renders the module menu view", async () => {
    const addViewVarContent = jest
      .spyOn(DynamicViews, "addViewVarContent")
      .mockResolvedValue(undefined);
    const ctx = { render: jest.fn().mockResolvedValue("<html></html>") };
    const viewVars: any = {};

    const result = await new ModuleMenu().getPluginData(ctx, viewVars);

    expect(result).toBe("<html></html>");
    expect(viewVars.UserHasPermissionOnElement).toBeInstanceOf(Function);
    expect(viewVars.pluginsMenus).toBe("");
    expect(addViewVarContent).toHaveBeenCalledWith(
      dynamicViewsDefinition,
      "root",
      "pluginsMenus",
      viewVars,
      ctx,
    );
    expect(ctx.render).toHaveBeenCalledWith(
      "plugins/_liberty_flag/views/module_menu",
      viewVars,
    );
  });
});

describe("permissions dynamic view", () => {
  it("exposes the permissions schema and renders the permissions view", async () => {
    const ctx = { render: jest.fn().mockResolvedValue("permissions") };
    const viewVars: any = {};

    const result = await new Permissions().getPluginData(ctx, viewVars);

    expect(result).toBe("permissions");
    expect(viewVars.libertyFlag_permissionsSchema).toBe(
      LibertyFlag_permissionsSchema,
    );
    expect(ctx.render).toHaveBeenCalledWith(
      "plugins/_liberty_flag/views/permissions",
      viewVars,
    );
  });
});
