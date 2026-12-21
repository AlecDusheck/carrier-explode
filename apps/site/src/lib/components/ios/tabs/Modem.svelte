<script lang="ts">
  import { page } from "$app/state";
  import { getAppleBundle, getAppleFile, getAppleModemHead } from "#lib/api/apple.remote.ts";
  import { getBundleOverrides } from "#lib/api/apple.remote.ts";
  import { modemCapabilities } from "@carrier-explode/decode-ios";
  import { modemHref, rawHref, verArgs } from "#lib/format.ts";
  import { phoneList, pickPhoneRow, rowKey } from "#lib/apple/phones.ts";
  import { APPLE_DOCS } from "#lib/apple/tree-docs.ts";
  import type { TabProps } from "#lib/types.ts";
  import FileBody from "../FileBody.svelte";
  import ModemDefaults from "../ModemDefaults.svelte";
  import ModemConfigView from "../../modem/ModemConfigView.svelte";
  import { tabPhoneRows } from "../phone-rows.ts";

  let { at }: TabProps = $props();

  const args = $derived(verArgs(at));
  const [bundle, ov, rows] = $derived(await Promise.all([getAppleBundle(args), getBundleOverrides(args), tabPhoneRows(at, "modem")]));
  const picked = $derived(pickPhoneRow(rows, page.url.searchParams.get("file")));
  const sel = $derived(picked.row);
  const phone = $derived(sel?.phones[0]);
  const caps = $derived(phone?.family ? modemCapabilities(phone.family.code) : undefined);
  const head = $derived(sel?.kind === "file" ? await getAppleModemHead({ ...args, path: sel.path }) : null);
</script>

{#if !rows.length}
  <p class="dimtext note">No modem override files.</p>
{/if}
{#if picked.missing}
  <div class="banner"><span class="mono">{picked.missing}</span> is not in this version; showing {sel?.phones.length ? phoneList(sel.phones) : sel && rowKey(sel)}.</div>
{/if}

{#if sel?.kind === "defaults"}
  <p class="dimtext note">No modem override file for {phoneList(sel.phones)}.</p>
{:else if sel}
  <!-- The file's own sections follow at the top level; its name heads them rather than boxing them. -->
  <p class="note">
    <b class="mono">{sel.path}</b>
    {#if phone?.family && ov}
      <span class="dimtext"><a href={modemHref("ios", ov.build, phone.family.code)}>Modem package</a></span>
    {:else if sel.phones.length}
      <span class="dimtext">{phoneList(sel.phones)}: no modem package</span>
    {/if}
  </p>
  {#if head}
    <ModemConfigView ref={{ kind: "bundle", ...args, path: sel.path }} {head} />
  {:else}
    <FileBody
      file={await getAppleFile({ ...args, path: sel.path })}
      ctx={{ platform: at.ref.platform, file: sel.path, cc: bundle.cc, docs: APPLE_DOCS }}
      raw={rawHref(at, sel.path)}
      devices={false}
    />
  {/if}
{/if}
{#if sel && at.ref.kind === "carrier" && phone && caps?.plaintextDefaults}
  <ModemDefaults {at} device={phone.code} phone={phoneList(sel.phones)} />
{/if}
