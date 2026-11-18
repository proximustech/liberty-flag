import { LibertyFlag_permissionsSchema } from "../../values/PermissionsSchema";

describe("PermissionsSchema", () => {
  it("defines the liberty_flag permissions", () => {
    expect(LibertyFlag_permissionsSchema.liberty_flag.label).toBe(
      "Liberty Flag",
    );
    expect(LibertyFlag_permissionsSchema.liberty_flag.schema).toEqual([
      { resource: "bucket", permissions: ["read", "write"] },
      { resource: "flag", permissions: ["read", "write"] },
      { resource: "tag", permissions: ["read", "write"] },
    ]);
  });
});
