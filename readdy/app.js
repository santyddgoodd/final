/* =========================
  POO + DOM + CRUD
========================= */

class School {
  constructor(data){ Object.assign(this, data); }
}

class SchoolStore {
  constructor(initial = []) {
    this.items = initial.map(d => new School(d));
  }
  all(){ return this.items; }
  add(school){ this.items.push(new School(school)); }
  remove(school){ this.items = this.items.filter(x => x !== school); }
}

class MapUI {
  constructor(mapElId){
    this.map = null;
    this.markers = [];
    this.mapElId = mapElId;
    this.darkStyle = [
      { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
      { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
      { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
      { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
      { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#263c3f" }] },
      { featureType: "road", elementType: "geometry", stylers: [{ color: "#38414e" }] },
      { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
      { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
      { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#746855" }] },
      { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#1f2835" }] },
      { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#f3d19c" }] },
      { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2f3948" }] },
      { featureType: "water", elementType: "geometry", stylers: [{ color: "#17263c" }] },
      { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#515c6d" }] },
      { featureType: "water", elementType: "labels.text.stroke", stylers: [{ color: "#17263c" }] },
    ];
  }
  init(center={lat:-34.6861, lng:-58.7092}, dark=false){
    this.map = new google.maps.Map(document.getElementById(this.mapElId), {
      zoom: 13, center, styles: dark ? this.darkStyle : []
    });
  }
  clearMarkers(){
    this.markers.forEach(m => m.setMap(null));
    this.markers = [];
  }
  renderMarkers(schools, onClick){
    this.clearMarkers();
    schools.forEach(s => {
      const m = new google.maps.Marker({
        position: { lat: s.latitud, lng: s.longitud },
        map: this.map,
        title: s.nombre,
        icon: { url:"https://cdn-icons-png.flaticon.com/512/5193/5193797.png", scaledSize:new google.maps.Size(48,48) }
      });
      m.addListener("click", () => onClick(s));
      this.markers.push(m);
    });
  }
  focus(lat, lng, zoom=15){
    this.map.panTo({lat, lng}); this.map.setZoom(zoom);
  }
  setDark(dark){
    this.map.setOptions({ styles: dark ? this.darkStyle : [] });
  }
}

class App {
  constructor(){
    this.store = new SchoolStore(window.ESCUELAS_DATA || []);
    this.mapUI = new MapUI("map");
    this.isDark = false;
    this.isAdmin = false;
    this.selected = null;

    // para rutas
    this.directionsService = null;
    this.directionsRenderer = null;
  }

  /* ===== init (callback maps) ===== */
  init(){
    const modoGuardado = localStorage.getItem("modoOscuro");
    this.isDark = modoGuardado === "true";
    this.mapUI.init({lat:-34.6861, lng:-58.7092}, this.isDark);

    this.renderList(this.store.all());
    this.bindUI();
  }

  bindUI(){
    // filtros + búsqueda
    byId("aplicarFiltros").addEventListener("click", () => this.applyFilters());
    byId("btnBuscar").addEventListener("click", () => this.applyFilters());
    byId("buscador").addEventListener("keypress", (e)=>{ if(e.key==="Enter") this.applyFilters(); });

    // info panel
    qs(".close-btn").addEventListener("click", () => {
      byId("infoPanel").style.display = "none";
      this.selected = null;
      this.fillEditForm(null);
    });

    // geolocalización
    byId("btnUbicacion").addEventListener("click", () => this.centerOnUser());

    // modo oscuro
    byId("btnModo").addEventListener("click", () => this.toggleDark());

    // login
    const loginPopup = byId("loginPopup");
    byId("userIcon").addEventListener("click", ()=> {
      loginPopup.style.display = loginPopup.style.display === "block" ? "none" : "block";
    });
    byId("loginBtn").addEventListener("click", ()=> this.login());

    // admin panel
    byId("hamburger").addEventListener("click", ()=> {
      if(!this.isAdmin) return;
      byId("adminPanel").classList.toggle("open");
      if(this.selected) this.fillEditForm(this.selected);
    });

    // admin acciones
    byId("btnAdmAgregar").addEventListener("click", ()=> this.adminAdd());
    byId("btnAdmGuardar").addEventListener("click", ()=> this.adminSave());
    byId("btnAdmEliminar").addEventListener("click", ()=> this.adminDelete());

    // 🚀 evento nuevo: cómo llegar
    if (byId("btnRuta")) {
      byId("btnRuta").addEventListener("click", () => this.calcularRuta());
    }
  }

  /* ===== render ===== */
  renderList(list){
    this.mapUI.renderMarkers(list, (school)=> this.showInfo(school));
  }

  showInfo(s){
    this.selected = s;

    byId("nombreEscuela").textContent = s.nombre;
    const ratingStars = "⭐".repeat(s.rating||0) + "☆".repeat(5-(s.rating||0));

    byId("contenidoInfo").innerHTML = `
      <div class="info-row"><strong>Modalidad:</strong>&nbsp;${(s.modalidades||[]).join(", ")}</div>
      <div class="info-row"><strong>Dirección:</strong>&nbsp;${s.direccion||""}</div>
      <div class="info-row"><strong>Turnos:</strong>&nbsp;${(s.turnos||[]).join(", ")}</div>
      <div class="info-row"><strong>Email:</strong>&nbsp;${s.email ? `<a href="mailto:${s.email}">${s.email}</a>` : ""}</div>
      <div class="info-row"><strong>Teléfono:</strong>&nbsp;${s.telefono ? `<a href="tel:${s.telefono}">${s.telefono}</a>` : ""}</div>
      <div class="info-row"><strong>Web:</strong>&nbsp;${s.web ? `<a href="${s.web}" target="_blank" rel="noopener">${s.web}</a>` : ""}</div>
      <div class="info-row"><strong>Calificación:</strong>&nbsp;${ratingStars}</div>
    `;

    byId("infoPanel").style.display = "block";
    this.mapUI.focus(s.latitud, s.longitud, 15);
  }

  /* ===== filtros / búsqueda ===== */
  applyFilters(){
    const modalidad = byId("filtroModalidad").value.trim().toLowerCase();
    const turno = byId("filtroTurno").value.trim().toLowerCase();
    const q = byId("buscador").value.trim().toLowerCase();

    const list = this.store.all().filter(e =>
      (modalidad === "" || (e.modalidades||[]).map(m=>m.toLowerCase()).includes(modalidad)) &&
      (turno === "" || (e.turnos||[]).map(t=>t.toLowerCase()).includes(turno)) &&
      (q === "" || (e.nombre||"").toLowerCase().includes(q))
    );

    this.renderList(list);
    if (list.length === 0) byId("infoPanel").style.display = "none";
  }

  /* ===== geolocalización ===== */
  centerOnUser(){
    if (!navigator.geolocation) return alert("Tu navegador no soporta geolocalización.");
    navigator.geolocation.getCurrentPosition(
      pos => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        this.mapUI.focus(c.lat, c.lng, 14);
      },
      () => alert("No se pudo obtener tu ubicación.")
    );
  }

  /* ===== modo oscuro ===== */
  toggleDark(){
    this.isDark = !this.isDark;
    if (this.isDark) {
      document.body.classList.add("dark-mode");
      this.mapUI.setDark(true);
      localStorage.setItem("modoOscuro","true");
    } else {
      document.body.classList.remove("dark-mode");
      this.mapUI.setDark(false);
      localStorage.setItem("modoOscuro","false");
    }
  }

  /* ===== login básico ===== */
  login(){
    const u = byId('username').value.trim();
    const p = byId('password').value.trim();
    const loginPopup = byId("loginPopup");

    if (u === 'admin' && p === '1234') {
      this.isAdmin = true;
      byId('hamburger').style.display = 'block';
      alert('Bienvenido, administrador');
    } else {
      this.isAdmin = false;
      byId('hamburger').style.display = 'none';
      alert('Usuario o contraseña incorrectos');
    }
    loginPopup.style.display = 'none';

    if (this.selected) this.showInfo(this.selected);
  }

  /* ===== Cómo llegar ===== */
  calcularRuta(){
    if (!this.selected) return alert("Seleccioná una escuela primero.");

    const travelMode = byId("modoViaje").value;
    const destino = { lat: this.selected.latitud, lng: this.selected.longitud };

    if (!this.directionsService) {
      this.directionsService = new google.maps.DirectionsService();
      this.directionsRenderer = new google.maps.DirectionsRenderer();
      this.directionsRenderer.setMap(this.mapUI.map);
    }

    navigator.geolocation.getCurrentPosition(pos => {
      const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };

      this.directionsService.route(
        {
          origin: origen,
          destination: destino,
          travelMode: google.maps.TravelMode[travelMode]
        },
        (result, status) => {
          if (status === "OK") {
            this.directionsRenderer.setDirections(result);
          } else {
            alert("No se pudo calcular la ruta: " + status);
          }
        }
      );
    });
  }
}

/* ===== Helpers DOM ===== */
function byId(id){ return document.getElementById(id); }
function qs(sel){ return document.querySelector(sel); }
function val(id){ const el = byId(id); return el ? el.value.trim() : ''; }
function set(id, v){ const el = byId(id); if (el) el.value = (v ?? ''); }
function toList(s){ return (s||'').split(',').map(x=>x.trim()).filter(Boolean); }
function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }
function numOr(v, d){ const n = parseFloat(v); return isNaN(n) ? d : n; }

/* ===== Bootstrap Maps callback ===== */
window.app = new App();
window.initMap = () => window.app.init();
