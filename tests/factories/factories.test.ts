import { BucketServiceFactory } from "../../factories/BucketServiceFactory";
import { FlagServiceFactory } from "../../factories/FlagServiceFactory";
import { TagServiceFactory } from "../../factories/TagServiceFactory";
import { DataPulseManagerServiceFactory } from "../../factories/DatePulseManagerServiceFactory";
import { BucketService } from "../../services/BucketService";
import { FlagService } from "../../services/FlagService";
import { TagService } from "../../services/TagService";
import { DataPulseManagerInternal } from "../../services/DataPulseManagerInternalService";

const PREFIX = "liberty_flag";
const permissions = [
  ["", "liberty_flag.bucket", "read"],
  ["", "liberty_flag.flag", "read"],
  ["", "liberty_flag.tag", "read"],
];

describe("FlagServiceFactory", () => {
  it("creates a FlagService with the default model", () => {
    const service = FlagServiceFactory.create(PREFIX, permissions);

    expect(service).toBeInstanceOf(FlagService);
    expect((service as any).serviceSecurityElement).toBe("liberty_flag.flag");
  });

  it("injects a custom model", () => {
    const model: any = {};
    const service = FlagServiceFactory.create(PREFIX, permissions, model);

    expect((service as any).flagModel).toBe(model);
  });
});

describe("BucketServiceFactory", () => {
  it("creates a BucketService with the default model and flag service", () => {
    const service = BucketServiceFactory.create(PREFIX, permissions);

    expect(service).toBeInstanceOf(BucketService);
    expect((service as any).serviceSecurityElement).toBe("liberty_flag.bucket");
  });

  it("injects a custom model and flag service", () => {
    const model: any = {};
    const flagService: any = {};
    const service = BucketServiceFactory.create(
      PREFIX,
      permissions,
      model,
      flagService,
    );

    expect((service as any).bucketModel).toBe(model);
    expect((service as any).flagService).toBe(flagService);
  });
});

describe("TagServiceFactory", () => {
  it("creates a TagService with the default dependencies", () => {
    const service = TagServiceFactory.create(PREFIX, permissions);

    expect(service).toBeInstanceOf(TagService);
    expect((service as any).serviceSecurityElement).toBe("liberty_flag.tag");
  });

  it("injects custom dependencies", () => {
    const model: any = {};
    const flagService: any = {};
    const bucketService: any = {};
    const service = TagServiceFactory.create(
      PREFIX,
      permissions,
      model,
      flagService,
      bucketService,
    );

    expect((service as any).tagModel).toBe(model);
    expect((service as any).flagService).toBe(flagService);
    expect((service as any).bucketService).toBe(bucketService);
  });
});

describe("DataPulseManagerServiceFactory", () => {
  it("creates an internal data pulse manager", () => {
    const manager = DataPulseManagerServiceFactory.create();

    expect(manager).toBeInstanceOf(DataPulseManagerInternal);
  });
});
