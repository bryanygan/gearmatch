import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openSearch } from "./open-search";

/** Opens product search without a keyboard shortcut. */
const SearchTrigger = () => (
  <Button
    type="button"
    variant="ghost"
    onClick={openSearch}
    aria-label="Search products"
    aria-haspopup="dialog"
    aria-keyshortcuts="Control+K Meta+K"
    className="h-11 min-w-11 gap-2 px-3 text-muted-foreground hover:text-foreground"
  >
    <Search className="h-5 w-5" />
    <span className="hidden xl:inline">Search</span>
  </Button>
);

export default SearchTrigger;
