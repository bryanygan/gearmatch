/** The search dialog lives in App, so buttons elsewhere open it with an event. */
export const OPEN_SEARCH_EVENT = "gearmatch:open-search";

export function openSearch() {
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
}
