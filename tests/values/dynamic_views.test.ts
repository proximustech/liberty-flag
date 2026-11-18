import { dynamicViewsDefinition } from "../../values/dynamic_views";

describe("dynamicViewsDefinition", () => {
  it("registers the plugin menu on the root view", () => {
    expect(dynamicViewsDefinition.root.pluginsMenus).toEqual([
      "../plugins/_lf_permissions/services/mystuf_menu_dynamic_view",
    ]);
  });

  it("registers the permissions widgets on the form views", () => {
    expect(dynamicViewsDefinition.bucket_form.pluginOperations).toEqual([
      "../plugins/_lf_permissions/services/permissions_dynamic_view",
    ]);
    expect(dynamicViewsDefinition.flag_form.pluginOperations).toEqual([
      "../plugins/_lf_permissions/services/permissions_dynamic_view",
    ]);
    expect(dynamicViewsDefinition.context_form.pluginOperations).toEqual([
      "../plugins/_lf_permissions/services/context_permissions_dynamic_view",
    ]);
  });
});
