// ARREGLAR RED (IPs estaticas) segun el router R-UNIVERSIDAD ya configurado:
//   G0/0.10 = 192.168.10.1 (VLAN 10)  G0/0.20 = 192.168.20.1 (VLAN 20)  -> Switch0
//   G0/1    = 192.168.30.1                                               -> Switch1
// Switch0: PC0-PC3 en VLAN 10, PC4-PC7 en VLAN 20, puerto hacia el router en trunk.
// Switch1: PC8, PC9, Printer0 en 192.168.30.0/24.
// Pegar en Extensions > Scripting > Script Engine (Script0.js) y pulsar Run File. Ver registro en Debug.

var NET = ipc.network();
var LOG = [];
function log(s) { LOG.push(s); try { dprint(s); } catch (e) {} }

function dev(names) {
  for (var i = 0; i < names.length; i++) { try { var d = NET.getDevice(names[i]); if (d) return d; } catch (e) {} }
  return null;
}

// Devuelve [nombreDispositivoVecino, nombrePuertoVecino] para un puerto
function vecino(d, portName) {
  try {
    var l = d.getPort(portName).getLink();
    if (!l) return null;
    var a = l.getPort1(), b = l.getPort2();
    var mio = (a.getOwnerDevice().getName() === d.getName() && a.getName() === portName);
    var o = mio ? b : a;
    return [o.getOwnerDevice().getName(), o.getName()];
  } catch (e) { return null; }
}

function cli(d, lines) {
  try { d.skipBoot(); } catch (e) {}
  d.enterCommand("enable", "user");
  d.enterCommand("configure terminal", "enable");
  for (var i = 0; i < lines.length; i++) d.enterCommand(lines[i], "");
  d.enterCommand("end", "");
  d.enterCommand("write memory", "enable");
}

// ---------- Router: dejar la config que ya tiene y asegurar que este encendida ----------
var r = dev(["Router0", "R-UNIVERSIDAD"]);
try {
  cli(r, [
    "interface GigabitEthernet0/0", "no shutdown", "exit",
    "interface GigabitEthernet0/0.10", "encapsulation dot1Q 10", "ip address 192.168.10.1 255.255.255.0", "exit",
    "interface GigabitEthernet0/0.20", "encapsulation dot1Q 20", "ip address 192.168.20.1 255.255.255.0", "exit",
    "interface GigabitEthernet0/1", "ip address 192.168.30.1 255.255.255.0", "no shutdown", "exit"
  ]);
  log("Router ok");
} catch (e) { log("!! router: " + e); }

// ---------- Switch0: VLANs, puertos de acceso y troncal ----------
var sw0 = dev(["Switch0"]);
var vlanDe = {};
for (var k = 0; k <= 3; k++) vlanDe["PC" + k] = 10;
for (var k = 4; k <= 7; k++) vlanDe["PC" + k] = 20;

var cmds = ["vlan 10", "name VLAN10", "exit", "vlan 20", "name VLAN20", "exit"];
var puertos = [];
for (var i = 1; i <= 24; i++) puertos.push("FastEthernet0/" + i);
puertos.push("GigabitEthernet0/1", "GigabitEthernet0/2");
for (var i = 0; i < puertos.length; i++) {
  var v = vecino(sw0, puertos[i]);
  if (!v) continue;
  if (vlanDe[v[0]]) {
    cmds.push("interface " + puertos[i], "switchport mode access", "switchport access vlan " + vlanDe[v[0]], "no shutdown", "exit");
    log("Switch0 " + puertos[i] + " -> " + v[0] + " VLAN " + vlanDe[v[0]]);
  } else if (r && v[0] === r.getName()) {
    cmds.push("interface " + puertos[i], "switchport mode trunk", "no shutdown", "exit");
    log("Switch0 " + puertos[i] + " -> router (TRUNK)");
  }
}
try { cli(sw0, cmds); log("Switch0 ok"); } catch (e) { log("!! Switch0: " + e); }

// ---------- Equipos finales ----------
function host(name, ip, gw) {
  try {
    var d = NET.getDevice(name);
    try { d.setDhcpFlag(false); } catch (e) {}
    var p = d.getPort("FastEthernet0");
    try { p.setDhcpClientFlag(false); } catch (e) {}
    p.setIpSubnetMask(ip, "255.255.255.0");
    try { p.setDefaultGateway(gw); } catch (e) {}
    try { d.setDefaultGateway(gw); } catch (e) {}
    log(name + " = " + ip + " gw " + gw);
  } catch (e) { log("!! " + name + ": " + e); }
}
for (var k = 0; k <= 3; k++) host("PC" + k, "192.168.10." + (10 + k), "192.168.10.1");
for (var k = 4; k <= 7; k++) host("PC" + k, "192.168.20." + (10 + k - 4), "192.168.20.1");
host("PC8", "192.168.30.10", "192.168.30.1");
host("PC9", "192.168.30.11", "192.168.30.1");
host("Printer0", "192.168.30.20", "192.168.30.1");

log("LISTO. Prueba desde PC0: ping 192.168.30.10 (envialo 2 veces)");
LOG.join("\n");
