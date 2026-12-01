// Construye en Packet Tracer 9 la red de la bolsa distribuida.
// Se ejecuta dentro de PT: Extensions > Scripting > Edit File Script Module >
// Script Engine > (pegar este archivo) > Run File.  Requiere privilegios de red.

var LW = ipc.appWindow().getActiveWorkspace().getLogicalWorkspace();
var NET = ipc.network();
var LOG = [];
function log(s) { LOG.push(s); try { dprint(s); } catch (e) {} }

var T = { router: 0, sw: 1, pc: 8, server: 9, laptop: 17 };
var AUTO = 8107, SERIAL = 8106;

function add(type, model, x, y, name) {
  var n = LW.addDevice(type, model, x, y);
  var d = NET.getDevice(n);
  d.setName(name);
  log("+ " + name + " (" + model + ")");
  return NET.getDevice(name);
}

function cli(name, lines) {
  var d = NET.getDevice(name);
  try { d.skipBoot(); } catch (e) {}
  d.enterCommand("enable", "user");
  d.enterCommand("configure terminal", "enable");
  var bad = 0;
  for (var i = 0; i < lines.length; i++) {
    var r = d.enterCommand(lines[i], "");
    var st = (r && r.length !== undefined) ? r[0] : r;
    if (st !== 0 && st !== undefined) { bad++; log("  ! " + name + ": [" + st + "] " + lines[i]); }
  }
  d.enterCommand("end", "");
  d.enterCommand("write memory", "enable");
  log("cfg " + name + " (" + lines.length + " lineas, " + bad + " con aviso)");
}

function host(name, ip, mask, gw, dns) {
  var d = NET.getDevice(name);
  var p = d.getPort("FastEthernet0");
  if (ip) {
    try { d.setDhcpFlag(false); } catch (e) {}
    p.setIpSubnetMask(ip, mask);
    p.setDefaultGateway(gw);
    try { d.setDefaultGateway(gw); } catch (e) {}
    if (dns) p.setDnsServerIp(dns);
  } else {
    d.setDhcpFlag(true);
  }
}

function link(a, pa, b, pb, t) {
  var ok = LW.createLink(a, pa, b, pb, t);
  log((ok ? "= " : "!! fallo enlace ") + a + " " + pa + " <-> " + b + " " + pb);
}

function serialCard(name) {
  var d = NET.getDevice(name);
  d.setPower(false);
  var ok = d.addModule("0/0", 2, "HWIC-2T");
  d.setPower(true);
  log("modulo HWIC-2T en " + name + ": " + ok);
}

// ---------- Dispositivos ----------
add(T.router, "2911", 430, 250, "R-CAMPUS");
add(T.sw, "2960-24TT", 430, 400, "SW-CORE");
add(T.pc, "PC-PT", 80, 560, "PC-TUNJA");
add(T.pc, "PC-PT", 210, 560, "PC-CAPITALES");
add(T.pc, "PC-PT", 340, 560, "PC-DEPARTAMENTOS");
add(T.pc, "PC-PT", 470, 560, "PC-COLOMBIA");
add(T.pc, "PC-PT", 640, 560, "PC-PRINCIPAL");
add(T.server, "Server-PT", 780, 560, "SRV-NATS-DASHBOARD");
add(T.router, "2911", 680, 90, "SATELITE-VSAT");
add(T.router, "2911", 930, 250, "R-ISP");
add(T.server, "Server-PT", 1130, 150, "SRV-BOLSAS-INTL");
add(T.router, "1941", 1000, 420, "R-HOGAR");
add(T.laptop, "Laptop-PT", 1130, 560, "LAPTOP-REMOTO");

serialCard("R-CAMPUS");
serialCard("SATELITE-VSAT");
serialCard("R-ISP");

// ---------- Cables ----------
link("R-CAMPUS", "GigabitEthernet0/0", "SW-CORE", "GigabitEthernet0/1", AUTO);
link("PC-TUNJA", "FastEthernet0", "SW-CORE", "FastEthernet0/1", AUTO);
link("PC-CAPITALES", "FastEthernet0", "SW-CORE", "FastEthernet0/2", AUTO);
link("PC-DEPARTAMENTOS", "FastEthernet0", "SW-CORE", "FastEthernet0/3", AUTO);
link("PC-COLOMBIA", "FastEthernet0", "SW-CORE", "FastEthernet0/4", AUTO);
link("PC-PRINCIPAL", "FastEthernet0", "SW-CORE", "FastEthernet0/10", AUTO);
link("SRV-NATS-DASHBOARD", "FastEthernet0", "SW-CORE", "FastEthernet0/11", AUTO);
link("R-CAMPUS", "GigabitEthernet0/1", "R-ISP", "GigabitEthernet0/0", AUTO);
link("R-CAMPUS", "Serial0/0/0", "SATELITE-VSAT", "Serial0/0/0", SERIAL);
link("SATELITE-VSAT", "Serial0/0/1", "R-ISP", "Serial0/0/0", SERIAL);
link("R-ISP", "GigabitEthernet0/1", "SRV-BOLSAS-INTL", "FastEthernet0", AUTO);
link("R-ISP", "GigabitEthernet0/2", "R-HOGAR", "GigabitEthernet0/0", AUTO);
link("R-HOGAR", "GigabitEthernet0/1", "LAPTOP-REMOTO", "FastEthernet0", AUTO);

// ---------- Configuracion IOS ----------
cli("SW-CORE", [
  "hostname SW-CORE",
  "no ip domain-lookup",
  "vlan 10", "name NODOS", "exit",
  "vlan 20", "name SERVIDORES", "exit",
  "interface range FastEthernet0/1 - 4",
  "description Nodos regionales (Tunja, Capitales, Departamentos, Colombia)",
  "switchport mode access", "switchport access vlan 10", "spanning-tree portfast", "exit",
  "interface range FastEthernet0/10 - 11",
  "description PC principal y servidor NATS/Dashboard",
  "switchport mode access", "switchport access vlan 20", "spanning-tree portfast", "exit",
  "interface GigabitEthernet0/1",
  "description Troncal hacia R-CAMPUS",
  "switchport mode trunk", "exit"
]);

cli("R-CAMPUS", [
  "hostname R-CAMPUS",
  "no ip domain-lookup",
  "interface GigabitEthernet0/0", "description Troncal a SW-CORE", "no shutdown", "exit",
  "interface GigabitEthernet0/0.10", "description VLAN 10 NODOS", "encapsulation dot1Q 10",
  "ip address 192.168.10.1 255.255.255.0", "exit",
  "interface GigabitEthernet0/0.20", "description VLAN 20 SERVIDORES", "encapsulation dot1Q 20",
  "ip address 192.168.20.1 255.255.255.0", "exit",
  "interface GigabitEthernet0/1", "description Fibra al ISP (enlace principal)",
  "ip address 10.0.0.1 255.255.255.252", "no shutdown", "exit",
  "interface Serial0/0/0", "description Enlace satelital VSAT (respaldo)",
  "ip address 10.0.0.5 255.255.255.252", "bandwidth 512", "clock rate 64000",
  "ip ospf cost 1000", "no shutdown", "exit",
  "ip dhcp excluded-address 192.168.10.1 192.168.10.20",
  "ip dhcp pool NODOS", "network 192.168.10.0 255.255.255.0",
  "default-router 192.168.10.1", "dns-server 192.168.20.20", "exit",
  "router ospf 1", "router-id 1.1.1.1",
  "network 192.168.10.0 0.0.0.255 area 0",
  "network 192.168.20.0 0.0.0.255 area 0",
  "network 10.0.0.0 0.0.0.3 area 0",
  "network 10.0.0.4 0.0.0.3 area 0", "exit"
]);

cli("SATELITE-VSAT", [
  "hostname SATELITE-VSAT",
  "no ip domain-lookup",
  "interface Serial0/0/0", "description Subida desde el campus",
  "ip address 10.0.0.6 255.255.255.252", "bandwidth 512", "clock rate 64000",
  "ip ospf cost 1000", "no shutdown", "exit",
  "interface Serial0/0/1", "description Bajada al telepuerto del ISP",
  "ip address 10.0.0.9 255.255.255.252", "bandwidth 512", "clock rate 64000",
  "ip ospf cost 1000", "no shutdown", "exit",
  "router ospf 1", "router-id 3.3.3.3",
  "network 10.0.0.4 0.0.0.3 area 0",
  "network 10.0.0.8 0.0.0.3 area 0", "exit"
]);

cli("R-ISP", [
  "hostname R-ISP",
  "no ip domain-lookup",
  "interface GigabitEthernet0/0", "description Fibra al campus",
  "ip address 10.0.0.2 255.255.255.252", "no shutdown", "exit",
  "interface GigabitEthernet0/1", "description Servidores de bolsas internacionales",
  "ip address 200.1.1.1 255.255.255.0", "no shutdown", "exit",
  "interface GigabitEthernet0/2", "description Red remota (respaldo Tailscale)",
  "ip address 10.0.0.13 255.255.255.252", "no shutdown", "exit",
  "interface Serial0/0/0", "description Telepuerto satelital",
  "ip address 10.0.0.10 255.255.255.252", "bandwidth 512", "clock rate 64000",
  "ip ospf cost 1000", "no shutdown", "exit",
  "router ospf 1", "router-id 2.2.2.2",
  "network 10.0.0.0 0.0.0.3 area 0",
  "network 10.0.0.8 0.0.0.3 area 0",
  "network 10.0.0.12 0.0.0.3 area 0",
  "network 200.1.1.0 0.0.0.255 area 0", "exit"
]);

cli("R-HOGAR", [
  "hostname R-HOGAR",
  "no ip domain-lookup",
  "interface GigabitEthernet0/0", "description Enlace al ISP",
  "ip address 10.0.0.14 255.255.255.252", "no shutdown", "exit",
  "interface GigabitEthernet0/1", "description LAN del hogar",
  "ip address 192.168.50.1 255.255.255.0", "no shutdown", "exit",
  "router ospf 1", "router-id 4.4.4.4",
  "network 10.0.0.12 0.0.0.3 area 0",
  "network 192.168.50.0 0.0.0.255 area 0", "exit"
]);

// ---------- Hosts ----------
host("PC-PRINCIPAL", "192.168.20.10", "255.255.255.0", "192.168.20.1", "192.168.20.20");
host("SRV-NATS-DASHBOARD", "192.168.20.20", "255.255.255.0", "192.168.20.1", "192.168.20.20");
host("SRV-BOLSAS-INTL", "200.1.1.10", "255.255.255.0", "200.1.1.1", "192.168.20.20");
host("LAPTOP-REMOTO", "192.168.50.10", "255.255.255.0", "192.168.50.1", "192.168.20.20");
host("PC-TUNJA"); host("PC-CAPITALES"); host("PC-DEPARTAMENTOS"); host("PC-COLOMBIA");

log("LISTO");
LOG.join("\n");
