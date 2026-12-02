import {next} from "@vercel/functions";
import {avaliarAcesso, cabecalhosAcesso} from "./api/_lib/acesso-http.js";

export const config = {matcher: "/:path*"};

export default async function middleware(request) {
  return (await avaliarAcesso(request)) ?? next({headers: cabecalhosAcesso(request)});
}
