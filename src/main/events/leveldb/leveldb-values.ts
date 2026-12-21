import { registerEvent } from "../register-event";
import { assertRendererSublevel } from "./renderer-access";
import { getSublevelByName } from "./helpers";
import { logger } from "@main/services";

const leveldbValues = async (
  _event: Electron.IpcMainInvokeEvent,
  sublevelName: string
) => {
  assertRendererSublevel(sublevelName);
  try {
    const sublevel = getSublevelByName(sublevelName);
    return sublevel.values().all();
  } catch (error) {
    logger.error("Error in leveldbValues", error);
    throw error;
  }
};

registerEvent("leveldbValues", leveldbValues);
