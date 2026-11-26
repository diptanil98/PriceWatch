import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { toUserDTO } from "@/lib/services/userService";

export const runtime = "nodejs";

export const GET = handle(async () => ok(toUserDTO(await requireUser())));
