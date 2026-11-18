import { MongoClient } from "mongodb";
import { MongoService } from "../../services/MongoService";

describe("MongoService", () => {
  it("creates a MongoClient from the configured uri", () => {
    const service = new MongoService();

    expect(service.getMongoClient()).toBeInstanceOf(MongoClient);
    expect(service.getMongoClient()).toBe(service.getMongoClient());
  });

  it("returns the same client instance on every call", () => {
    const service = new MongoService();
    const first = service.getMongoClient();
    const second = service.getMongoClient();

    expect(first).toBe(second);
  });

  it("dispose closes the client", async () => {
    const service = new MongoService();
    const close = jest
      .spyOn(service.getMongoClient(), "close")
      .mockResolvedValue(undefined);

    await service.dispose();

    expect(close).toHaveBeenCalledTimes(1);
  });
});
