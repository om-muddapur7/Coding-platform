import { apiHandler } from "../server/index.js";

export default {
  fetch(request: Request) {
    return apiHandler(request, process.env);
  },
};
