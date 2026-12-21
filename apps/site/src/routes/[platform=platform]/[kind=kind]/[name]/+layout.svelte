<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { getSourceHead } from "#lib/api/sources.remote.ts";
  import { headAt, verOf } from "#lib/at.ts";
  import { link, versionHref } from "#lib/format.ts";
  import { linePath, type SourceRef } from "@carrier-explode/schema/types";
  import type { SourceHead } from "#lib/server/head.ts";
  import { namedVariant } from "#lib/guess.ts";
  import { visitor } from "#lib/visitor.svelte.ts";
  import { overviewChoice, tabView, type TabView } from "#lib/components/views.ts";
  import { TABS } from "../../../../params.ts";
  import LinePicker from "#lib/components/LinePicker.svelte";
  import Tabs from "#lib/components/Tabs.svelte";
  import Pane from "#lib/components/Pane.svelte";
  import SourceIcon from "#lib/components/SourceIcon.svelte";
  import SourceName from "#lib/components/SourceName.svelte";
  import VersionPicker from "#lib/components/VersionPicker.svelte";

  let { params, children } = $props();

  const ver = $derived(verOf({ ...params, line: page.params.line, version: page.params.version }));
  // Switching version keeps the tab, but not the file or query within it.
  const open = $derived(TABS.find((t) => t === page.params.tab));
  const tab = $derived(open ?? "");
  const lineHref = (ref: SourceRef, line: string): string => link(linePath(ref, line) + (tab ? `/${tab}` : ""));
  // What the head shows comes from the head alone: while another source loads, the URL already names it.
  const viewOf = (h: SourceHead): TabView | undefined => (open === undefined ? undefined : tabView(h.ref.platform, open));

  // A URL naming no line shows the default line; at its head, the phone the browser names has a better one where the source has its line.
  $effect(() => {
    const g = visitor.guess;
    if (page.params.line !== undefined || g === null) return;
    const head = getSourceHead(ver);
    const from = page.url.href;
    void (async () => {
      const h = await head;
      const line = namedVariant(h.lines, g)?.code;
      const better = line !== undefined && line !== h.line && h.entry.slug === h.head;
      if (better && page.url.href === from) await goto(lineHref(h.ref, line), { replace: true });
    })();
  });
</script>

<!-- Name, then the page's choices in order (device, version, a tab's phone), and the tab row: each keeps its height while the version loads, so the pane below never jumps. -->
<div class="bundle-head">
  <span class="ident">
    <Pane quiet>
      {@const h = await getSourceHead(ver)}
      <span class="picture-slot"><SourceIcon picture={h.picture} /></span>
      <b><SourceName brand={h.brand} code={h.ref.name} withCode /></b>
    </Pane>
  </span>
  <div class="choices">
    <Pane quiet>
      {@const h = await getSourceHead(ver)}
      {@const view = viewOf(h)}
      {@const overview = open === undefined ? overviewChoice(h.ref.platform) : null}
      <!-- Each loads in one expression: a branch's await reruns with the new state before the branch is left. -->
      {@const TabChoice = view?.Choice ? (await view.Choice()).default : null}
      {@const OverviewChoice = overview ? (await overview()).default : null}
      <LinePicker head={h} href={(line) => lineHref(h.ref, line)} />
      {#if view?.versioned ?? true}
        <VersionPicker timeline={h.timeline} current={h.entry.slug} shipping={h.current} href={(slug) => versionHref({ ...headAt(h), version: slug }, tab)} />
      {/if}
      {#if open && TabChoice}
        <TabChoice at={headAt(h)} tab={open} />
      {:else if OverviewChoice}
        <OverviewChoice at={headAt(h)} />
      {/if}
    </Pane>
  </div>
</div>
<nav class="tabs-slot">
  <Pane quiet>
    {@const h = await getSourceHead(ver)}
    <Tabs at={headAt(h)} />
  </Pane>
</nav>

{@render children()}
