import { revalidatePath, revalidateTag } from "next/cache";
import { PORTFOLIO_CACHE_TAG } from "./portfolio-data";

export function revalidatePortfolio() {
    // Immediate expiry ({ expire: 0 }) prevents serving stale cached content on the first load after an edit.
    revalidateTag(PORTFOLIO_CACHE_TAG, { expire: 0 });
    revalidatePath("/", "layout");
    revalidatePath("/");
}
