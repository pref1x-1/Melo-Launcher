import { registerEvent } from "../register-event";
import { assertRendererSublevel } from "./renderer-access";
import { getSublevelByName } from "./helpers";
import { logger } from "@main/services";

const leveldbClear = async (
  _event: Electron.IpcMainInvokeEvent,
  sublevelName: string
) => {
  assertRendererSublevel(sublevelName, true);
  try {
    const sublevel = getSublevelByName(sublevelName);
    await sublevel.clear();
  } catch (error) {
    logger.error("Error in leveldbClear", error);
    throw error;
  }
};

registerEvent("leveldbClear", leveldbClear);
