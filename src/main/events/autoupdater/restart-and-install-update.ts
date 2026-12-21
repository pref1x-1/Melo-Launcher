import { registerEvent } from "../register-event";
import { UpdateManager } from "../../services/update-manager";

export const restartAndInstallUpdate = () => UpdateManager.installVerifiedUpdate();

registerEvent("restartAndInstallUpdate", restartAndInstallUpdate);
