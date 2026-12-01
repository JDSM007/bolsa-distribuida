# Red de la bolsa distribuida en Cisco Packet Tracer 9

Archivo final sugerido: `red_packet_tracer/bolsa_distribuida.pkt`

## 1. Qué muestra la topología

```
                         SATELITE-VSAT  (enlace satelital de respaldo, serial 512 kbps, costo OSPF 1000)
                        /  S0/0/0   S0/0/1 \
          10.0.0.4/30  /                     \ 10.0.0.8/30
                      /                       \
  [LAN CAMPUS]   R-CAMPUS ---- fibra 10.0.0.0/30 ---- R-ISP (Internet) ---- SRV-BOLSAS-INTL 200.1.1.10
                 G0/0 (troncal)                        G0/2 | 10.0.0.12/30
                     |                                   R-HOGAR ---- LAPTOP-REMOTO 192.168.50.10
                  SW-CORE (2960)                                     (nodo por Tailscale desde casa)
   VLAN 10 NODOS (DHCP)                  VLAN 20 SERVIDORES
   PC-TUNJA  PC-CAPITALES                PC-PRINCIPAL 192.168.20.10 (mercado internacional + coordinador)
   PC-DEPARTAMENTOS  PC-COLOMBIA         SRV-NATS-DASHBOARD 192.168.20.20 (NATS 4222, dashboard 8000, DNS)
```

- Los 4 nodos regionales están en la VLAN 10 y reciben IP por DHCP del router (192.168.10.21 en adelante).
- El PC principal y el servidor NATS/Dashboard están en la VLAN 20 con IP fija. En la vida real el broker corre dentro del PC principal; en el diagrama se separa para que se vea el servicio.
- R-CAMPUS hace router-on-a-stick (subinterfaces G0/0.10 y G0/0.20) y DHCP.
- Salida a Internet por fibra (principal). Si la fibra cae, OSPF reencamina solo por el satélite (costo 1000), así se muestra el respaldo.
- R-HOGAR + LAPTOP-REMOTO representan un integrante conectado desde otra red (como con Tailscale).
- Enrutamiento: OSPF área 0 en los 4 routers.

## 2. Tabla de direcciones

| Equipo | Interfaz | IP / máscara | Gateway |
|---|---|---|---|
| R-CAMPUS | G0/0.10 | 192.168.10.1/24 | - |
| R-CAMPUS | G0/0.20 | 192.168.20.1/24 | - |
| R-CAMPUS | G0/1 (fibra) | 10.0.0.1/30 | - |
| R-CAMPUS | S0/0/0 (satélite) | 10.0.0.5/30 | - |
| SATELITE-VSAT | S0/0/0 / S0/0/1 | 10.0.0.6/30 / 10.0.0.9/30 | - |
| R-ISP | G0/0 / G0/1 / G0/2 / S0/0/0 | 10.0.0.2/30, 200.1.1.1/24, 10.0.0.13/30, 10.0.0.10/30 | - |
| R-HOGAR | G0/0 / G0/1 | 10.0.0.14/30, 192.168.50.1/24 | - |
| PC-TUNJA, PC-CAPITALES, PC-DEPARTAMENTOS, PC-COLOMBIA | Fa0 | DHCP (192.168.10.21+) | 192.168.10.1 |
| PC-PRINCIPAL | Fa0 | 192.168.20.10/24 | 192.168.20.1 |
| SRV-NATS-DASHBOARD | Fa0 | 192.168.20.20/24 | 192.168.20.1 |
| SRV-BOLSAS-INTL | Fa0 | 200.1.1.10/24 | 200.1.1.1 |
| LAPTOP-REMOTO | Fa0 | 192.168.50.10/24 | 192.168.50.1 |

DNS en todos: 192.168.20.20.

## 3. Opción rápida: que Packet Tracer lo construya solo (script)

1. Abre Packet Tracer con un archivo nuevo (File > New).
2. Menú **Extensions > Scripting > Edit File Script Module**.
3. Pestaña **General**: en *Security Privileges* marca todas las casillas.
4. Pestaña **Script Engine**: botón para agregar un archivo nuevo (p. ej. `red.js`), pega todo el contenido de `construir_red.js` y pulsa **Run File**.
5. Abre **Debug** para ver el registro (debe terminar en `LISTO`). Si una línea dice `!!` o `!`, ese paso hay que hacerlo a mano (sección 4).
6. Antes de guardar, **borra `red.js` del Script Engine** (para que el .pkt no pida permisos al abrirse) y cierra la ventana.
7. Espera ~30 s a que OSPF converja y los PCs reciban DHCP, y guarda: **File > Save As** → `red_packet_tracer\bolsa_distribuida.pkt`.

## 4. Opción manual (si el script falla)

### 4.1 Poner equipos
- Routers: 3 × **2911** (R-CAMPUS, SATELITE-VSAT, R-ISP) y 1 × **1941** (R-HOGAR).
- Switch: **2960-24TT** (SW-CORE).
- End devices: 5 × **PC-PT** (PC-TUNJA, PC-CAPITALES, PC-DEPARTAMENTOS, PC-COLOMBIA, PC-PRINCIPAL), 2 × **Server-PT** (SRV-NATS-DASHBOARD, SRV-BOLSAS-INTL), 1 × **Laptop-PT** (LAPTOP-REMOTO).
- Renombra cada equipo (clic en el nombre bajo el icono, o pestaña Config > Display Name).

### 4.2 Tarjeta serial en los 3 routers 2911
Clic en el router > pestaña **Physical** > apagar el equipo (botón de power) > arrastrar **HWIC-2T** al primer slot vacío (slot 0/0) > encender. Repetir en R-CAMPUS, SATELITE-VSAT y R-ISP.

### 4.3 Cables (rayo "Automatically Choose Connection Type" o los indicados)
| Desde | Puerto | Hasta | Puerto | Cable |
|---|---|---|---|---|
| R-CAMPUS | G0/0 | SW-CORE | G0/1 | Cobre directo |
| PC-TUNJA / CAPITALES / DEPARTAMENTOS / COLOMBIA | Fa0 | SW-CORE | Fa0/1 / 0/2 / 0/3 / 0/4 | Cobre directo |
| PC-PRINCIPAL | Fa0 | SW-CORE | Fa0/10 | Cobre directo |
| SRV-NATS-DASHBOARD | Fa0 | SW-CORE | Fa0/11 | Cobre directo |
| R-CAMPUS | G0/1 | R-ISP | G0/0 | Cobre cruzado (o fibra visual) |
| R-CAMPUS | S0/0/0 | SATELITE-VSAT | S0/0/0 | Serial DCE (empezar en R-CAMPUS) |
| SATELITE-VSAT | S0/0/1 | R-ISP | S0/0/0 | Serial DCE (empezar en SATELITE) |
| R-ISP | G0/1 | SRV-BOLSAS-INTL | Fa0 | Cobre cruzado |
| R-ISP | G0/2 | R-HOGAR | G0/0 | Cobre cruzado |
| R-HOGAR | G0/1 | LAPTOP-REMOTO | Fa0 | Cobre cruzado |

### 4.4 Configuración CLI (pestaña CLI de cada equipo; pegar tras `enable` y `configure terminal`)

**SW-CORE**
```
hostname SW-CORE
no ip domain-lookup
vlan 10
 name NODOS
vlan 20
 name SERVIDORES
interface range FastEthernet0/1 - 4
 switchport mode access
 switchport access vlan 10
 spanning-tree portfast
interface range FastEthernet0/10 - 11
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
interface GigabitEthernet0/1
 switchport mode trunk
end
write memory
```

**R-CAMPUS**
```
hostname R-CAMPUS
no ip domain-lookup
interface GigabitEthernet0/0
 description Troncal a SW-CORE
 no shutdown
interface GigabitEthernet0/0.10
 encapsulation dot1Q 10
 ip address 192.168.10.1 255.255.255.0
interface GigabitEthernet0/0.20
 encapsulation dot1Q 20
 ip address 192.168.20.1 255.255.255.0
interface GigabitEthernet0/1
 description Fibra al ISP (principal)
 ip address 10.0.0.1 255.255.255.252
 no shutdown
interface Serial0/0/0
 description Enlace satelital VSAT (respaldo)
 ip address 10.0.0.5 255.255.255.252
 bandwidth 512
 clock rate 64000
 ip ospf cost 1000
 no shutdown
ip dhcp excluded-address 192.168.10.1 192.168.10.20
ip dhcp pool NODOS
 network 192.168.10.0 255.255.255.0
 default-router 192.168.10.1
 dns-server 192.168.20.20
router ospf 1
 router-id 1.1.1.1
 network 192.168.10.0 0.0.0.255 area 0
 network 192.168.20.0 0.0.0.255 area 0
 network 10.0.0.0 0.0.0.3 area 0
 network 10.0.0.4 0.0.0.3 area 0
end
write memory
```

**SATELITE-VSAT**
```
hostname SATELITE-VSAT
no ip domain-lookup
interface Serial0/0/0
 description Subida desde el campus
 ip address 10.0.0.6 255.255.255.252
 bandwidth 512
 ip ospf cost 1000
 no shutdown
interface Serial0/0/1
 description Bajada al telepuerto del ISP
 ip address 10.0.0.9 255.255.255.252
 bandwidth 512
 clock rate 64000
 ip ospf cost 1000
 no shutdown
router ospf 1
 router-id 3.3.3.3
 network 10.0.0.4 0.0.0.3 area 0
 network 10.0.0.8 0.0.0.3 area 0
end
write memory
```

**R-ISP**
```
hostname R-ISP
no ip domain-lookup
interface GigabitEthernet0/0
 description Fibra al campus
 ip address 10.0.0.2 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 description Servidores de bolsas internacionales
 ip address 200.1.1.1 255.255.255.0
 no shutdown
interface GigabitEthernet0/2
 description Red remota (respaldo Tailscale)
 ip address 10.0.0.13 255.255.255.252
 no shutdown
interface Serial0/0/0
 description Telepuerto satelital
 ip address 10.0.0.10 255.255.255.252
 bandwidth 512
 ip ospf cost 1000
 no shutdown
router ospf 1
 router-id 2.2.2.2
 network 10.0.0.0 0.0.0.3 area 0
 network 10.0.0.8 0.0.0.3 area 0
 network 10.0.0.12 0.0.0.3 area 0
 network 200.1.1.0 0.0.0.255 area 0
end
write memory
```

**R-HOGAR**
```
hostname R-HOGAR
no ip domain-lookup
interface GigabitEthernet0/0
 ip address 10.0.0.14 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 ip address 192.168.50.1 255.255.255.0
 no shutdown
router ospf 1
 router-id 4.4.4.4
 network 10.0.0.12 0.0.0.3 area 0
 network 192.168.50.0 0.0.0.255 area 0
end
write memory
```

(Si `clock rate` da aviso en un extremo DTE, ignóralo: solo aplica al extremo DCE.)

### 4.5 Equipos finales (Desktop > IP Configuration)
- PC-TUNJA, PC-CAPITALES, PC-DEPARTAMENTOS, PC-COLOMBIA: seleccionar **DHCP**.
- PC-PRINCIPAL: 192.168.20.10 / 255.255.255.0, gateway 192.168.20.1, DNS 192.168.20.20.
- SRV-NATS-DASHBOARD: 192.168.20.20 / 255.255.255.0, gateway 192.168.20.1. En *Services*: HTTP encendido (dashboard), DNS encendido con registro A `bolsa.local → 192.168.20.20`.
- SRV-BOLSAS-INTL: 200.1.1.10 / 255.255.255.0, gateway 200.1.1.1.
- LAPTOP-REMOTO: 192.168.50.10 / 255.255.255.0, gateway 192.168.50.1, DNS 192.168.20.20.

### 4.6 Notas en el lienzo (icono "Place Note", tecla N)
Pon etiquetas: "VLAN 10 NODOS 192.168.10.0/24 (DHCP)", "VLAN 20 SERVIDORES — NATS :4222, Dashboard :8000", "Fibra (principal)", "Enlace satelital VSAT (respaldo)", "INTERNET / ISP", "Integrante remoto (Tailscale)".

## 5. Pruebas para la presentación

Desde **PC-TUNJA > Desktop > Command Prompt**:
```
ipconfig                      (debe mostrar 192.168.10.2x)
ping 192.168.20.20            (nodo -> broker NATS: entre VLANs)
ping 200.1.1.10               (salida a Internet por fibra)
ping 192.168.50.10            (integrante remoto)
tracert 200.1.1.10            (2 saltos: 192.168.10.1 -> 10.0.0.2)
```
Desde el navegador del PC-TUNJA (Desktop > Web Browser): `http://192.168.20.20` o `http://bolsa.local` → página del dashboard.

**Demostración del respaldo satelital:**
1. En R-CAMPUS: `configure terminal` → `interface g0/1` → `shutdown`.
2. Espera ~10 s y repite `tracert 200.1.1.10` desde PC-TUNJA: ahora pasa por 10.0.0.6 (satélite) y 10.0.0.10.
3. `no shutdown` para volver a la fibra.

Comandos útiles en routers: `show ip interface brief`, `show ip route`, `show ip ospf neighbor`, `show ip dhcp binding`. En el switch: `show vlan brief`, `show interfaces trunk`.

Si un PC no toma IP por DHCP: en IP Configuration cambia a Static y otra vez a DHCP.
