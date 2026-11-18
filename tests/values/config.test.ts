import { Config } from "../../values/config";

describe("Config", () => {
  it("reads the plugin configuration from the environment", () => {
    expect(Config.LIBERTY_FLAG_PLUGIN_MONGO_URI).toBe(
      process.env.LIBERTY_FLAG_PLUGIN_MONGO_URI,
    );
    expect(Config.LIBERTY_FLAG_READ_ACCESS_TOKEN).toBe(
      process.env.LIBERTY_FLAG_READ_ACCESS_TOKEN,
    );
    expect(Config.LIBERTY_FLAG_WRITE_ACCESS_TOKEN).toBe(
      process.env.LIBERTY_FLAG_WRITE_ACCESS_TOKEN,
    );
  });

  it("uses the deterministic test tokens", () => {
    expect(Config.LIBERTY_FLAG_READ_ACCESS_TOKEN).toBe(
      "test-read-access-token",
    );
    expect(Config.LIBERTY_FLAG_WRITE_ACCESS_TOKEN).toBe(
      "test-write-access-token",
    );
  });
});
