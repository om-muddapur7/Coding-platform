import { apiHandler } from "../server";

export default {
  fetch(request: Request) {
    return apiHandler(request, process.env);
  },
};
