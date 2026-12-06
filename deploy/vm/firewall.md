# Cloud firewall for the Abysscan VM

SPEC section 10: inbound 80 and 443 from anywhere, 22 from the operator's IP only. Create the firewall in your provider's console
by hand (Hetzner: **Firewalls > Create Firewall**, then apply it to the server); nothing in this repository calls a cloud API.

## Rules

A provider firewall filters **inbound** traffic only and drops anything no rule accepts. Add every rule for both IPv4 and IPv6 where
the VM has an IPv6 address.

| Action | Protocol | Port | Source | Why |
|---|---|---|---|---|
| Accept | TCP | 80 | Anywhere (`0.0.0.0/0`, `::/0`) | Let's Encrypt HTTP challenge and the redirect to HTTPS |
| Accept | TCP | 443 | Anywhere (`0.0.0.0/0`, `::/0`) | The site |
| Accept | TCP | 22 | `<operator IP>/32` (IPv6: `/128`) | SSH. Never "Anywhere" |

- **Do not open** 4173 (the controller listens on loopback only), 2019 (Caddy admin, loopback only) or UDP 443 (HTTP/3; browsers fall
  back to HTTPS over TCP).
- **No outbound rules.** The provider firewall does not filter traffic that leaves the VM. Sandbox containers have no network at all
  (`--network none`); the host can reach the internet for apt, Docker Hub and the inference provider.
- If your IP changes, edit the SSH rule in the provider console **and** re-run `setup.sh --operator-ip <new IP>` so the host firewall
  (ufw) allows the new address too. The VM has two layers on purpose: the provider firewall in front, `ufw` on the host.
- If you lock yourself out of SSH, use the provider's web console on the server page (no SSH needed), fix the rule, and carry on.
- If the site sits behind Cloudflare's proxy, you may restrict 80 and 443 to Cloudflare's published ranges instead of "Anywhere".

## Check from outside

From a machine that is **not** the operator IP, after DNS points at the VM:

```
nmap -Pn -p 22,80,443,2019,4173 <vm-ip>      # 80 and 443 open; 22, 2019 and 4173 filtered
curl -sI http://<host>/ | head -1            # 308 redirect to https
curl -s https://<host>/api/health            # {"ok":true,...}
```
