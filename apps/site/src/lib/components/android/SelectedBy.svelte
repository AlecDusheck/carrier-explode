<script lang="ts">
  import type { CarrierListView } from "#lib/server/android/carrier-list.ts";
  import type { SelectionRule } from "#lib/settings.ts";
  import SelectionTable from "../SelectionTable.svelte";

  /** carrier_list.pb's rules for one canonical name; `list` is the version's own file, null for the newest build's. */
  let { rules, list }: { rules: readonly SelectionRule[]; list: Pick<CarrierListView, "version" | "total"> | null } = $props();
</script>

{#if list}<p class="dimtext note">{rules.length} of {list.total} rules{list.version ? `, version ${list.version}` : ""}</p>{/if}
{#if rules.length}<SelectionTable {rules} />{/if}
