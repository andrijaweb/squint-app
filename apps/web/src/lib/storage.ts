import { createStorage } from "@squint/storage";
import { env } from "./env";

export const storage = createStorage({
  driver: env.STORAGE_DRIVER,
  localDir: env.STORAGE_LOCAL_DIR,
});
