<script lang="ts">
  import { getModemPackageHeader } from "#lib/api/apple.remote.ts";
  import type { ModemCapabilities } from "@carrier-explode/decode-ios";
  import { humanBytes, link } from "#lib/format.ts";
  import type { ImageModem } from "./types";

  // Other iOS versions with this modem are one pick away in the page's iOS picker.
  let { modem, caps, defaultBundle }: { modem: ImageModem; caps: ModemCapabilities | undefined; defaultBundle: string | null } = $props();
  const s = $derived(await getModemPackageHeader(modem.package.id));
</script>

<fieldset class="hgroup">
  <legend>Firmware</legend>
  <div class="hscroll">
    <table class="grid fit">
      <tbody>
        {#if s.package.version}<tr><td class="k">Version</td><td class="mono">{s.package.version}</td></tr>{/if}
        {#if s.kind === "ftab"}
          {#if s.package.date}<tr><td class="k">Built</td><td class="mono">{s.package.date}</td></tr>{/if}
          {#if s.package.chip}<tr><td class="k">Chip</td><td class="mono">{s.package.chip}{#if s.package.chipRevision}<span class="dimtext sp">revision {s.package.chipRevision}</span>{/if}</td></tr>{/if}
          {#if s.package.build}<tr><td class="k">Build</td><td class="mono">{s.package.build}</td></tr>{/if}
          <tr><td class="k">Entries</td><td>{s.entries.length}</td></tr>
        {:else if s.package.chipId}
          <tr><td class="k">Chip ID</td><td class="mono">{s.package.chipId}</td></tr>
        {/if}
        <tr><td class="k">Size</td><td>{humanBytes(modem.package.size)}</td></tr>
        {#if caps?.carrierConfigIn === "bundle"}
          <tr><td class="k">Carrier config</td><td>bundles' <span class="mono">.der.pri</span>, <span class="mono">.der.gri</span></td></tr>
          <tr>
            <td class="k">Band tables</td>
            <td>{#if defaultBundle}<a class="mono" href={link(defaultBundle + "/files/global_setting_G.der.gri")}>global_setting_G.der.gri</a>{:else}<span class="mono">global_setting_G.der.gri</span>{/if}</td>
          </tr>
        {:else if !caps?.plaintextDefaults}
          <tr><td class="k">Carrier config</td><td>bundles' <span class="mono">.der.pri</span></td></tr>
        {/if}
      </tbody>
    </table>
  </div>
</fieldset>
