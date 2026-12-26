import { execute, type Job } from "./execute";

addEventListener("message", (event: MessageEvent<Job>) => postMessage(execute(event.data)));
postMessage("ready");
