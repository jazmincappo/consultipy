"use strict";

// Menú de navegación
const menu = document.querySelector("#menu");
const capa = document.querySelector(".capa-menu");
const cerrar = document.querySelector("#cerrarMenu");

function mostrarMenu(abierto) {
    menu.setAttribute("aria-expanded", String(abierto));
    capa.inert = !abierto;
    document.body.classList.toggle("menu-abierto", abierto);
    for (const zona of document.querySelectorAll("body > main, body > footer")) {
        zona.inert = abierto;
    }
    if (abierto) cerrar.focus({ preventScroll: true });
    else menu.focus({ preventScroll: true });
}

menu.addEventListener("click", () => mostrarMenu(capa.inert));
document.addEventListener("click", evento => {
    const enlace = evento.target.closest('#navegacion a[href^="#"]');
    if (enlace) {
        evento.preventDefault();
        irASeccion(enlace.hash);
        return;
    }
    if (!capa.inert && evento.target !== menu &&
        (evento.target === capa || evento.target.closest("a, #cerrarMenu"))) {
        mostrarMenu(false);
    }
});
document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && !capa.inert) mostrarMenu(false);
});

// Buscar todas las palabras en preguntas y respuestas.
const preguntas = [...document.querySelectorAll("#faq details")];
const buscar = document.querySelector("#buscar");
const normalizar = texto => texto.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

// Animar la altura real de cada respuesta, incluso al invertir el movimiento.
const movimientos = new Map();

function desplegar(tarjeta, abrir) {
    const inicio = tarjeta.offsetHeight;
    movimientos.get(tarjeta)?.cancel();
    tarjeta.open = true;
    tarjeta.classList.toggle("cerrando", !abrir);
    const fin = abrir ? tarjeta.scrollHeight : tarjeta.querySelector("summary").offsetHeight;
    const movimiento = tarjeta.animate(
        [{ height: inicio + "px" }, { height: fin + "px" }],
        { duration: 500, easing: "ease-in-out" }
    );
    movimientos.set(tarjeta, movimiento);
    movimiento.onfinish = () => {
        if (movimientos.get(tarjeta) !== movimiento) return;
        tarjeta.open = abrir;
        tarjeta.classList.remove("cerrando");
        movimientos.delete(tarjeta);
    };
}

for (const tarjeta of preguntas) {
    if (!tarjeta.animate) continue;
    tarjeta.removeAttribute("name");
    tarjeta.querySelector("summary").addEventListener("click", evento => {
        evento.preventDefault();
        const abrir = !tarjeta.open || tarjeta.classList.contains("cerrando");
        if (abrir) {
            for (const otra of preguntas) {
                if (otra !== tarjeta && otra.open && !otra.classList.contains("cerrando")) {
                    desplegar(otra, false);
                }
            }
        }
        desplegar(tarjeta, abrir);
    });
}

function resaltar(elemento, palabras) {
    const texto = elemento.textContent;
    elemento.textContent = "";
    let inicio = 0;
    const plano = normalizar(texto);
    while (inicio < texto.length) {
        const coincidencias = palabras.map(palabra => ({
            posicion: plano.indexOf(palabra, inicio),
            longitud: palabra.length
        })).filter(item => item.posicion >= 0);
        coincidencias.sort((a, b) => a.posicion - b.posicion || b.longitud - a.longitud);
        if (!coincidencias.length) break;
        const { posicion, longitud } = coincidencias[0];
        const marca = document.createElement("mark");
        marca.textContent = texto.slice(posicion, posicion + longitud);
        elemento.append(texto.slice(inicio, posicion), marca);
        inicio = posicion + longitud;
    }
    elemento.append(texto.slice(inicio));
}

buscar.addEventListener("input", () => {
    const palabras = normalizar(buscar.value).split(/\s+/).filter(Boolean);
    for (const pregunta of preguntas) {
        const texto = normalizar(pregunta.textContent);
        pregunta.hidden = !palabras.every(palabra => texto.includes(palabra));
        if (pregunta.hidden) {
            movimientos.get(pregunta)?.cancel();
            movimientos.delete(pregunta);
            pregunta.classList.remove("cerrando");
            pregunta.open = false;
        }
        else for (const parte of pregunta.children) resaltar(parte, palabras);
    }
    document.querySelector("#sinResultados").hidden = preguntas.some(item => !item.hidden);
});

// Envío único a Formspree. Conservar el texto si falla.
const formulario = document.querySelector("#contactanos form");
const boton = formulario.querySelector("button");
const estado = formulario.querySelector('[role="status"]');
const campos = formulario.querySelectorAll("input, textarea");

formulario.addEventListener("input", () => {
    estado.textContent = "";
});
formulario.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (boton.disabled) return;

    const datos = Object.fromEntries(new FormData(formulario));
    if (Object.values(datos).some(valor => !valor.trim())) {
        estado.textContent = "Completá todos los campos.";
        return;
    }

    boton.disabled = true;
    campos.forEach(campo => campo.readOnly = true);
    estado.textContent = "Enviando…";
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 20000);
    try {
        const respuesta = await fetch(formulario.action, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(datos),
            signal: control.signal
        });
        if (!respuesta.ok) throw new Error("Envío rechazado");
        formulario.reset();
        estado.textContent = "¡Tu mensaje ha sido enviado con éxito!";
    } catch {
        estado.textContent = "No se pudo confirmar el envío. Conservamos tu mensaje en el formulario.";
    } finally {
        clearTimeout(limite);
        boton.disabled = false;
        campos.forEach(campo => campo.readOnly = false);
    }
});

// Repetir la entrada cuando el elemento vuelve a la pantalla.
if ("IntersectionObserver" in window) {
    const observador = new IntersectionObserver(entradas => {
        let orden = 0;
        for (const { target, isIntersecting, intersectionRatio } of entradas) {
            if (!isIntersecting) {
                target.classList.remove("visible");
            } else if (intersectionRatio >= 0.08 && !target.classList.contains("visible")) {
                target.style.setProperty("--demora", Math.min(orden++, 2) * 140 + "ms");
                target.classList.add("visible");
            }
        }
    }, { threshold: [0, 0.08] });

    document.querySelectorAll("#contactanos form, #contactanos h2, .tarjetas article, #kalyaan > *, #faq, #funcionalidades h2")
        .forEach(elemento => observador.observe(elemento));
}

// Tienda y navegación entre secciones
const insignia = document.querySelector(".google-play img");
function usarTexto() {
    insignia.hidden = true;
    insignia.nextElementSibling.hidden = false;
}
insignia.addEventListener("error", usarTexto);
if (insignia.complete && !insignia.naturalWidth) usarTexto();
const cabecera = document.querySelector("header");
const destinos = [...document.querySelectorAll('#navegacion a[href^="#"]')];
const secciones = destinos.map(a => document.querySelector(a.hash));
const reducir = matchMedia("(prefers-reduced-motion: reduce)");
let viaje;
function indicarSeccion() {
    cabecera.classList.toggle("con-sombra", scrollY > 5);
    const limite = cabecera.offsetHeight + 8;
    let indice = secciones.findLastIndex(s => s.getBoundingClientRect().top <= limite);
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) indice = destinos.length - 1;
    destinos.forEach((a,i) => {
        if (i === Math.max(0, indice)) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
    });
}
function irASeccion(hash) {
    cancelAnimationFrame(viaje);
    const origen = scrollY;
    const recorrido = document.querySelector(hash).getBoundingClientRect().top - cabecera.offsetHeight;
    const inicio = performance.now();
    function avanzar(ahora) {
        const t = Math.min(1, Math.max(0, ahora - inicio) / 430);
        window.scrollTo({top: origen + recorrido * (1 - (1-t)**3), behavior: "instant"});
        if (t < 1) viaje = requestAnimationFrame(avanzar);
        else indicarSeccion();
    }
    viaje = requestAnimationFrame(avanzar);
}
window.addEventListener("scroll", indicarSeccion, {passive:true});
window.addEventListener("resize", indicarSeccion);
window.addEventListener("load", indicarSeccion);
indicarSeccion();

// Ondas sobre la silueta del cerebro
const cerebro = document.querySelector(".ilustracion");
cerebro.addEventListener("click", () => {
    const borde = cerebro.querySelector("path");
    for (const delay of [0, 180, 360]) {
        const onda = borde.cloneNode();
        borde.parentNode.append(onda);
        onda.animate([{opacity:1, transform:"scale(1)"},{opacity:0, transform:"scale(1.36)"}],
            {duration:850, delay, easing:"ease-out"}).onfinish = () => onda.remove();
    }
});

// Pizarra: el recorte excluye el marco, las tizas y la paleta.
const lienzo = document.querySelector(".pizarra canvas");
const tiza = lienzo.getContext("2d");
tiza.clip(new Path2D("M124 135 H324 V235 Q308 220 282 229 Q254 233 254 278 H181 V261 H133 V278 H124 Z"));
tiza.lineCap = "round";
tiza.lineWidth = 4;
tiza.strokeStyle = "white";
let anterior, espera, borrado, puntero = null;
function dibujar(e) {
    const caja = lienzo.getBoundingClientRect();
    const x = (e.clientX-caja.left)*450/caja.width;
    const y = (e.clientY-caja.top)*450/caja.height;
    if (borrado) {
        tiza.clearRect(0,0,450,450);
        borrado.cancel();
        borrado = null;
    }
    tiza.beginPath();
    tiza.moveTo(anterior?.x ?? x-.1, anterior?.y ?? y);
    tiza.lineTo(x,y);
    tiza.stroke();
    anterior = {x,y};
}
lienzo.addEventListener("pointerdown", e => {
    if (puntero !== null || e.button !== 0) return;
    puntero = e.pointerId;
    clearTimeout(espera);
    anterior = null;
    lienzo.setPointerCapture(puntero);
    dibujar(e);
});
lienzo.addEventListener("pointermove", e => {
    if (e.pointerId === puntero) dibujar(e);
});

function terminarTrazo(e) {
    if (e.pointerId !== puntero) return;
    puntero = anterior = null;
    espera = setTimeout(() => {
        const efecto = lienzo.animate([{opacity:1},{opacity:0}], {duration:2200, fill:"forwards"});
        borrado = efecto;
        efecto.onfinish = () => {
            if (efecto !== borrado) return;
            tiza.clearRect(0,0,450,450);
            efecto.cancel();
            borrado = null;
        };
    }, 1800);
}
for (const tipo of ["pointerup","pointercancel","lostpointercapture"]) {
    lienzo.addEventListener(tipo, terminarTrazo);
}

// Luna
function lanzar(x, y, iconos, cantidad = 9) {
    const ancho = document.documentElement.clientWidth;
    const alto = window.innerHeight;
    const base = Math.min(46, Math.max(32, ancho * .085), ancho * .15);
    // Lanzar hacia el lado con más espacio vertical.
    const haciaArriba = y >= alto * .45;
    for (let i = 0; i < cantidad; i++) {
        const pieza = document.createElement("span");
        pieza.className = "chispa";
        pieza.setAttribute("aria-hidden", "true");
        const emoji = iconos[i % iconos.length];
        if (emoji === "🇵🇾") {
            const bandera = document.querySelector(".fechas .bandera-py").cloneNode(true);
            bandera.style.width = "1.2em";
            pieza.append(bandera);
        } else pieza.textContent = emoji;
        const tam = base * (emoji === "🐾" ? 1.52 : emoji === "💚" ? 1.24 : 1);
        pieza.style.fontSize = tam + "px";
        pieza.style.left = x + "px";
        pieza.style.top = y + "px";
        document.body.append(pieza);

        const lado = 2 * i / (cantidad - 1) - 1;
        const margen = Math.max(base, ancho * .08);
        const dx = ancho / 2 + lado * (ancho / 2 - margen) - x;
        const nivel = .12 + .30 * lado ** 2 + (i % 2 === 1 && cantidad > 3 ? .22 : 0);
        const destino = (haciaArriba ? nivel : 1 - nivel) * alto;
        const dy = Math.max(tam, Math.min(alto - tam, destino)) - y;
        const giro = lado * 28 + Math.random() * 12 - 6;
        const posicion = (avance, escala, caida = 0) =>
            "translate(-50%, -50%) translate(" + dx * avance + "px," +
            (dy * avance + caida) + "px) rotate(" + giro * avance +
            "deg) scale(" + escala + ")";

        pieza.animate([
            {transform: posicion(0, .45), opacity: 1, easing: "cubic-bezier(.18,.68,.3,1)"},
            {transform: posicion(.9, 1.12), opacity: 1, offset: .54},
            {transform: posicion(.97, 1), opacity: 1, offset: .72},
            {transform: posicion(1, .94, alto * .07), opacity: 0}
        ], {duration: 3200 + Math.random() * 400}).onfinish = () => pieza.remove();
    }
}
const lunas = document.querySelectorAll(".luna");
let efectoLuna = "normal";
const premios = {
    normal: ["🐾","💚","⭐"],
    halloween: ["🎃","🦇","💀","🍬","👻"],
    navidad: ["🎁","🦴","⚽","🎄","⛄"],
    septiembre: ["💛","💛","💛"],
    salud: ["💚","💚","💚"],
    paraguay: ["❤️","🇵🇾","🤍","🇵🇾","💙"]
};

// También funciona sobre la copia de Luna que aparece en la vista previa.
document.addEventListener("click", e => {
    const luna = e.target.closest("button.luna");
    if (!luna) return;
    const caja = luna.getBoundingClientRect();
    const x = e.detail ? e.clientX : caja.left+caja.width/2;
    const y = e.detail ? e.clientY : caja.top+caja.height/2;
    if (!reducir.matches) {
        luna.animate([{scale:"1"},{scale:".94"},{scale:"1.06"},{scale:"1"}],{duration:420});
        luna.querySelector(".capa-vampira")?.animate(
            [{transform:"scaleX(1)"},{transform:"scaleX(1.14)"},{transform:"scaleX(1)"}],
            {duration:500, easing:"ease-out"});
    }
    if (efectoLuna === "enero") confeti(x,y);
    else {
        const iconos = premios[efectoLuna];
        const cantidad = ["halloween","navidad","paraguay"].includes(efectoLuna) ? iconos.length : 9;
        lanzar(x,y,iconos,cantidad);
    }
});

// Fechas según el calendario local del visitante.
function confeti(origenX=innerWidth/2, origenY=innerHeight*.9) {
    const colores = ["#00ffa6","#ffca36","#ff5986","#33b5e5","#957aff"];
    for (let i=0; i<66; i++) {
        const papel = document.createElement("i");
        papel.className = "confeti";
        papel.style.background = colores[i % colores.length];
        document.body.append(papel);
        const x = Math.random()*innerWidth;
        const y = innerHeight*(.08 + Math.random()*.42);
        papel.animate([
            {transform: "translate("+origenX+"px,"+origenY+"px) rotate(0deg)"},
            {transform: "translate("+x+"px,"+y+"px) rotate(370deg)", offset:.4, opacity:1},
            {transform: "translate("+x+"px,103vh) rotate(840deg)", opacity:0}
        ], {duration:1700+Math.random()*900, easing:"ease-out"}).onfinish = () => papel.remove();
    }
}
function celebrar(fecha) {
    document.querySelectorAll(".confeti, .chispa").forEach(n => n.remove());
    const dia = fecha.getDate(), mes = fecha.getMonth()+1;
    document.body.classList.toggle("amarillo", mes === 9);
    const navidad = mes === 12 && [24,25].includes(dia);
    const halloween = mes === 10 && dia === 31;
    const independencia = mes === 5 && [14,15].includes(dia);
    document.body.classList.toggle("paraguay", independencia);
    efectoLuna = navidad ? "navidad" : halloween ? "halloween" :
        independencia ? "paraguay" : mes === 9 ? "septiembre" :
        mes === 10 && dia === 10 ? "salud" :
        mes === 1 && dia === 1 ? "enero" : "normal";
    document.querySelectorAll(".disfraz, .celebracion").forEach(n => n.remove());
    if (navidad || halloween) {
        for (const luna of lunas) {
            if (halloween) {
                const svg = document.querySelector("#vampira").content.firstElementChild.cloneNode(true);
                svg.setAttribute("viewBox", luna.closest(".tarjetas") ? "-38 0 582 500" : "0 0 500 500");
                svg.setAttribute("aria-hidden","true");
                svg.classList.add("disfraz");
                luna.append(svg);
                continue;
            }
            const alto = luna.closest(".tarjetas") ? 189 : 220;
            const traje = '<path fill="#c72439" d="M62 41 Q102 -31 163 32 L178 62 Q147 45 145 47Z"/><g fill="white" stroke="#ddebe9"><rect x="59" y="31" width="98" height="17" rx="9"/><circle cx="177" cy="61" r="11"/></g>';
            luna.insertAdjacentHTML("beforeend", '<svg aria-hidden="true" class="disfraz" viewBox="0 0 220 '+alto+'"><g transform="translate(0 '+(alto===220?8:0)+')">'+traje+'</g></svg>');
        }
    }
    if (mes === 9) {
        cabecera.insertAdjacentHTML("afterend", '<aside class="celebracion"><strong>💛 Septiembre Amarillo · Mes de la prevención del suicidio 💛</strong><span>Escuchar sin juzgar y acompañar también es cuidar.</span></aside>');
    }
    if (mes === 1 && dia === 1) {
        confeti();
        for (const x of [.22,.5,.78]) lanzar(innerWidth*x, innerHeight*.55, ["✨","✦","⭐"]);
    }
    if (mes === 10 && dia === 10) {
        cabecera.insertAdjacentHTML("afterend",'<aside class="celebracion"><strong>💚 Día Mundial de la Salud Mental 💚</strong><span>Hacer una pausa y pedir apoyo también es cuidarte.</span></aside>');
    }
}
const botonesFecha = document.querySelectorAll("[data-fecha]");
const muestra = document.querySelector("#mensajeFecha");
const lunaFechas = document.querySelector("#muestra .luna");
let vistaPrevia = false;
const volverHoy = document.querySelector("#hoy");
function previsualizar(boton) {
    muestra.replaceChildren();
    for (const opcion of botonesFecha) {
        opcion.setAttribute("aria-pressed", String(opcion === boton));
    }
    vistaPrevia = Boolean(boton);
    if (!boton) {
        celebrar(new Date());
        muestra.textContent = "Luna es el chatbot de ConsultiPY";
        return;
    }
    const [mes, dia] = boton.dataset.fecha.split("-").map(Number);
    celebrar(new Date(new Date().getFullYear(), mes-1, dia));
    const mensaje = document.querySelector(".celebracion");
    if (mensaje) muestra.append(mensaje.cloneNode(true));
    else if (mes === 1) muestra.append("🎉 ¡Feliz Año Nuevo!");
    else if (mes === 5) muestra.append("¡Feliz Día de la Independencia, Paraguay!");
    else muestra.append(mes === 12 ? "Luna tiene un gorrito de Navidad." : "Luna se volvió vampira, aux!");

}
for (const boton of botonesFecha) {
    boton.setAttribute("aria-pressed", "false");
    boton.addEventListener("click", () => previsualizar(boton));
}
volverHoy.addEventListener("click", () => {
    previsualizar(null);
    // El filtro sigue la silueta transparente de Luna y su disfraz.
    lunaFechas.getAnimations().filter(a => a.id === "brilloLuna").forEach(a => a.cancel());
    const apagado = "drop-shadow(0 0 0 transparent) drop-shadow(0 0 0 transparent)";
    const luz = "drop-shadow(0 0 4px white) drop-shadow(0 0 12px #00ffa6)";
    lunaFechas.animate([
        {filter: apagado},
        {filter: luz, offset: .28},
        {filter: "drop-shadow(0 0 7px white) drop-shadow(0 0 24px #00ffa6)", offset: .58},
        {filter: apagado}
    ], {id: "brilloLuna", duration: 1400, easing: "ease-in-out"});
});

function actualizarFecha() {
    const hoy = new Date();
    if (!vistaPrevia) celebrar(hoy);
    const siguiente = new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+1);
    setTimeout(actualizarFecha, siguiente-hoy+100);
}
actualizarFecha();

// Red neuronal sobre la silueta de portada
(() => {
    const svg = cerebro.querySelector("svg");
    const red = document.createElementNS(svg.namespaceURI, "g");
    red.setAttribute("class", "neuronas");
    svg.append(red);
    const puntos = [[91,23],[74,39],[98,53],[61,62],[79,75],[96,91],[60,88],[86,108]];
    const luces = [];
    for (const lado of [1,-1]) {
        const nodos = puntos.map(([x,y]) => [110 + lado*(x-110), y]);
        for (const [i,j] of [[0,1],[1,2],[1,3],[2,4],[3,4],[4,5],[4,6],[5,7]]) {
            const [x,y] = nodos[i], [a,b] = nodos[j];
            const linea = document.createElementNS(svg.namespaceURI,"line");
            for (const [k,v] of Object.entries({x1:x,y1:y,x2:a,y2:b,stroke:"#00bc91","stroke-width":1.4})) linea.setAttribute(k,v);
            red.append(linea);
            luces.push([linea,(x+a)/2,(y+b)/2]);
        }
        for (const [x,y] of nodos) {
            const nodo = document.createElementNS(svg.namespaceURI,"circle");
            for (const [k,v] of Object.entries({cx:x,cy:y,r:3,fill:"white",stroke:"#00cb97"})) nodo.setAttribute(k,v);
            red.append(nodo);
            luces.push([nodo,x,y]);
        }
    }
    let pausa;
    function iluminar(x,y) {
        for (const [el,a,b] of luces) el.style.opacity = Math.max(0,1.4-Math.hypot(x-a,y-b)/48);
    }
    function seguir(e) {
        const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        iluminar(p.x,p.y);
    }
    cerebro.addEventListener("pointermove",seguir);
    cerebro.addEventListener("pointerdown",seguir);
    cerebro.addEventListener("pointerleave",e => {
        clearTimeout(pausa);
        pausa = setTimeout(() => iluminar(-200,0),e.pointerType==="touch" ? 700 : 0);
    });
    cerebro.addEventListener("pointerenter",()=>clearTimeout(pausa));
    cerebro.addEventListener("click",e=>{
        if (!e.detail) {
            iluminar(110,63);
            pausa = setTimeout(()=>iluminar(-200,0),900);
        }
    });
})();

// Demostraciones locales. Las zonas se expresan en porcentajes de cada imagen.
(() => {
    const dimensiones = {
        consola:[458,421], reloj:[613,607], lapiz:[500,500], biblio:[536,502],
        panic:[331,278], preguntas:[1080,964], perfil:[689,569], registro:[1080,943],
        clinicas:[1341,1049], doctores:[1600,1248],
        meditation:[277,297], sugerencias:[1080,1271], graficos:[1254,1254]
    };
    const breve = matchMedia("(prefers-reduced-motion: reduce)");
    function animar(el, pasos, duracion, demora=0, quitar=true) {
        const anim = el.animate(pasos,{duration:duracion,delay:demora,fill:"backwards",easing:"ease-in-out"});
        if (quitar) anim.onfinish = () => el.remove();
        return anim;
    }
    for (const [id,[w,h]] of Object.entries(dimensiones)) {
        const img = document.querySelector('.tarjetas img[src^="images/'+id+'."]');
        if (!img) continue;
        const caja = document.createElement("div"), zona = document.createElement("div");
        caja.className = "demostracion";
        zona.className = "escenario";
        zona.style.setProperty("--ancho",300*w/h+"px");
        zona.style.aspectRatio = w+"/"+h;
        img.replaceWith(caja);
        caja.append(zona);
        zona.append(img);
        function boton(nombre, accion, x=0,y=0,ancho=100,alto=100) {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("aria-label",nombre);
            Object.assign(b.style,{left:x+"%",top:y+"%",width:ancho+"%",height:alto+"%"});
            b.addEventListener("click",accion);
            zona.append(b);
            return b;
        }
        function efecto(texto, clase="", x=50,y=50) {
            const el = document.createElement("span");
            el.className = "efecto-demo "+clase;
            el.innerText = texto;
            el.style.left = x+"%";
            el.style.top = y+"%";
            zona.append(el);
            return el;
        }
        function aviso(texto, clase="", y=50, duracion=3400) {
            zona.querySelector(".aviso")?.remove();
            const el = efecto(texto,"aviso "+clase,50,y);
            el.setAttribute("role","status");
            const inicio = breve.matches ? "none" : clase==="ficha" ? "translateX(70%)" : "translateY(10px)";
            animar(el,[{opacity:0,transform:inicio},{opacity:1,transform:"none",offset:500/duracion},
                {opacity:1,transform:"none",offset:1-500/duracion},{opacity:0,transform:inicio}],duracion).effect.updateTiming({easing:"linear"});
        }
        if (id==="consola") {
            for (const [nombre,x,y,d,color] of [
                ["Arriba",66.4,39,4.4,"#29ff56"],["Izquierda",62,43.6,4.4,"#ff00ce"],
                ["Derecha",70.8,43.6,4.4,"#ff1325"],["Abajo",66.4,48.1,4.4,"#1684ff"],
                ["Cruceta",33,43.5,11,"#36ff66"],["Joystick izquierdo",42.5,52.5,6.5],
                ["Joystick derecho",57.2,52.5,6.5]
            ]) {
                const tam = Math.max(4.5,d+0.1);
                boton(nombre,()=>{
                    const luz = efecto("", "destello"+(nombre==="Cruceta"?" cruz":""),x,y);
                    Object.assign(luz.style,{width:d+"%",aspectRatio:"1",color:color||"hsl("+Math.random()*360+" 100% 60%)"});
                    animar(luz,[{opacity:1},{opacity:1},{opacity:0}],950);
                },x-tam/2,y-tam*w/h/2,tam,tam*w/h);
            }
        }
        if (id==="reloj") boton("Hacer sonar el reloj",()=>{
            const giros = [0,-12,12,-12,12,-11,11,-10,10,-9,9,-7,7,0];
            animar(img,giros.map(a=>({transform:"rotate("+a+"deg)"})),780,0,false);
        });
        if (id==="lapiz") boton("Marcar el test",()=>{
            zona.querySelector(".test-marcado")?.remove();
            const marca = efecto("","test-marcado",44.4,50.8);
            marca.innerHTML='<svg viewBox="0 0 100 100"><path d="M21 51 L42 72 L80 29" fill="none" stroke="#009467" stroke-width="10" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/></svg>';
            animar(marca.querySelector("path"),[{strokeDashoffset:1},{strokeDashoffset:0}],650,0,false);
            animar(marca,[{opacity:1},{opacity:0}],450,1900);
        });
        if (id==="biblio") boton("Lluvia de letras",()=>{
            if (zona.querySelector(".palabra")) return;
            const palabra = efecto("","palabra",50,74);
            for (const [i,l] of Array.from("ConsultiPY").entries()) {
                const letra = document.createElement("span");
                letra.textContent = l;
                palabra.append(letra);
                animar(letra,[
                    {opacity:0,transform:"translateY(-62cqw)"},
                    {opacity:1,offset:.25},
                    {transform:"translateY(0)",offset:.86},
                    {transform:"translateY(-4px)",offset:.93},
                    {transform:"translateY(0)"}
                ],850,i*105,false);
            }
            animar(palabra,[{opacity:1},{opacity:0}],600,4400);
        });

        if (id==="panic") boton("Simular botón de pánico sin llamar",()=>{
            zona.classList.add("ventana-panico");
            zona.querySelector(".ambulancia-demo")?.remove();
            animar(img,[{scale:1},{scale:.88},{scale:1}],360,0,false);
            // El aro interior está centrado en (160, 132) en la imagen original.
            for (const demora of [0, 360, 720]) {
                const onda = efecto("","onda-roja",160*100/w,132*100/h);
                animar(onda,[
                    {scale:1,opacity:1},
                    {scale:1.22,opacity:.8,offset:.42},
                    {scale:1.6,opacity:0}
                ],1050,demora).effect.updateTiming({fill:"none"});
            }
            aviso("Simulación · Sin llamada","",88);
            const auto = document.createElement("span");
            auto.className="ambulancia-demo";
            auto.textContent="🚑";
            auto.setAttribute("aria-hidden","true");
            zona.append(auto);
            const recorrido = animar(auto,
                [{transform:"translateX(-100%) scaleX(-1)"},{transform:"translateX(100cqw) scaleX(-1)"}],3650);
            recorrido.effect.updateTiming({fill:"both"});
        });
        if (id==="meditation") {
            let temporizador;
            function ocultarNotas() {
                clearTimeout(temporizador);
                zona.querySelectorAll(".nota-musical").forEach(nota => {
                    nota.getAnimations().forEach(animacion => animacion.cancel());
                    nota.remove();
                });
                control.setAttribute("aria-pressed","false");
            }
            const control = boton("Mostrar u ocultar notas musicales", () => {
                if (zona.querySelector(".nota-musical")) return ocultarNotas();
                control.setAttribute("aria-pressed","true");
                temporizador = setTimeout(ocultarNotas,5000);
                const inicio = document.timeline.currentTime;
                for (const [emoji,x,signo] of [["🎵",22,1],["🎶",78,-1]]) {
                    const nota = efecto(emoji,"nota-musical",x,21);
                    nota.setAttribute("aria-hidden","true");
                    const movimiento = nota.animate([
                        {transform:"translateY("+signo*55+"%)"},
                        {transform:"translateY("+signo*(-55)+"%)"}
                    ], {duration:1900,iterations:Infinity,direction:"alternate",easing:"ease-in-out"});
                    movimiento.startTime = inicio;
                }
            });
            control.setAttribute("aria-pressed","false");
        }
        if (id==="sugerencias") {
            let tarea;
            boton("Escribir una sugerencia de ejemplo",()=>{
                clearInterval(tarea);
                zona.querySelector(".mensaje-demo")?.remove();
                zona.querySelector(".envio-demo")?.remove();
                const campo = efecto("","mensaje-demo",50,64.6);
                const texto = "Corregir la sección de Juegos";
                let i = 0;
                tarea = setInterval(()=>{
                    campo.textContent = texto.slice(0,++i);
                    if (i === texto.length) {
                        clearInterval(tarea);
                        const fondo = efecto("","envio-demo",50,91.5);
                        const enviar = document.createElement("span");
                        fondo.append(enviar);
                        const pulso = animar(enviar,[
                            {transform:"scale(1)"},
                            {transform:"scale(.86)",offset:.45},
                            {transform:"scale(1)"}
                        ],480,350,false);
                        pulso.onfinish = () => fondo.remove();
                        animar(campo,[{opacity:1},{opacity:0}],600,4500);
                    }
                },85);
            });
        }
        if (id==="graficos") boton("Mostrar gráfico de ejemplo",()=>{
            zona.querySelector(".grafico-demo")?.remove();
            const dibujo = efecto("","grafico-demo");
            const series = [
                ["#F01823",[72,60,75,23,65,86,86,69,41,63,77,27,70]],
                ["#F5C400",[31,19,34,45,22,86,86,47,18,36,19,33,15]],
                ["#33B5E5",[43,35,52,31,46,86,86,35,28,47,29,58,31]],
                ["#8BCC00",[80,73,64,78,58,86,86,76,62,72,49,76,64]],
                ["#E600B8",[60,72,50,65,38,86,86,56,73,24,60,46,53]]
            ];
            const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
            svg.setAttribute("viewBox","0 0 100 100");
            svg.setAttribute("aria-hidden","true");
            dibujo.append(svg);
            const ejes = document.createElementNS(svg.namespaceURI,"path");
            ejes.setAttribute("d","M8 9 V88 H94");
            ejes.setAttribute("stroke","black");
            svg.append(ejes);
            for (const [color,valores] of series) {
                const linea = document.createElementNS(svg.namespaceURI,"polyline");
                linea.setAttribute("stroke",color);
                linea.setAttribute("points",valores.map((y,i)=>(8+i*7)+","+y).join(" "));
                svg.append(linea);
            }
            animar(dibujo,[
                {transform:"scale(.04)",opacity:0},
                {transform:"scale(1)",opacity:1,offset:.2},
                {transform:"scale(1)",opacity:1,offset:.86},
                {transform:"scale(.9)",opacity:0}
            ],4500);
        });
        if (id==="preguntas") {
            let tarea;
            boton("Mostrar frase de ánimo",()=>{
                clearInterval(tarea);
                zona.querySelector(".frase")?.remove();
                const frase = efecto("","frase",16,67);
                frase.style.translate="0 -50%";
                const mensaje="¿Dónde está Luna?";
                const nombre = document.createElement("span");
                nombre.style.color = "#FFFF00";
                const inicioNombre = mensaje.indexOf("Luna");
                let i=0;
                tarea=setInterval(()=>{
                    if (i === inicioNombre) frase.append(nombre);
                    const destino = i >= inicioNombre && i < inicioNombre + 4 ? nombre : frase;
                    destino.append(mensaje[i++]);
                    if (i===mensaje.length) {
                        clearInterval(tarea);
                        animar(frase,[{opacity:1},{opacity:0}],500,2350);
                    }
                },95);
            },2,59,96,17);
        }
        if (id==="perfil") {
            boton("Simular eliminar cuenta",()=>aviso("Eliminando...","seguridad",14),0,0,100,23);
            boton("Simular cerrar sesión",()=>aviso("Cerrando...","",40),0,23,100,34);
            boton("Ver perfil de Luna",()=>aviso("Luna","ficha",78),0,57,100,43);
        }
        if (id==="registro") boton("Simular acceso restringido",()=>{
            aviso("🔒 ENCRIPTADO\nAcceso restringido","seguridad",50,6500);
        });
        if (id==="clinicas") boton("Recorrer el mapa en taxi",()=>{
            zona.querySelector(".pista-taxi")?.remove();
            const taxi=efecto("🚕","taxi");
            taxi.style.fontSize="7cqw";
            // Limitar el recorrido al mapa blanco de la imagen original.
            const pista = document.createElement("div");
            pista.className = "pista-taxi";
            pista.style.cssText = "position:absolute;inset:0;pointer-events:none;clip-path:inset(34.8% 15.06% 8.01% 15.14%)";
            zona.append(pista);
            pista.append(taxi);
            const borde = 1139 + w * 0.06;
            const ruta = [
                [0,borde,779], [500,1080,810], [820,990,830], [2130,622,902],
                [2250,605,899], [3150,670,664]
            ];
            for (let salto=0; salto<6; salto++) {
                const inicio = 3150 + salto*250;
                ruta.push([inicio+125,670,650], [inicio+250,670,664]);
            }
            ruta.push([5060,681,563], [6100,960,522], [6600,1090,506], [7110,borde,490]);
            const duracion = ruta[ruta.length-1][0];
            const trayecto = animar(taxi,ruta.map(([ms,x,y])=>({
                offset:ms/duracion, left:100*x/w+"%", top:100*y/h+"%",
                easing:ms>=3150 && ms<4650 ? "ease-in-out" : "linear"
            })),duracion);
            trayecto.effect.updateTiming({easing:"linear"});
            trayecto.onfinish = () => pista.remove();
        });
        if (id==="doctores") {
            const recibir=boton("Simular recepción de correo",()=>{
                const carta=document.createElement("button");
                carta.type="button";
                carta.className="carta";
                carta.innerText="💌 Correo nuevo\nAbrir mensaje";
                zona.append(carta);
                recibir.hidden=true;
                animar(carta,[{opacity:0,transform:breve.matches?"none":"translateY(-30%)"},{opacity:1,transform:"none"}],500,0,false);
                carta.focus({preventScroll:true});
                carta.onclick=()=>{
                    carta.remove();
                    recibir.hidden=false;
                    recibir.focus({preventScroll:true});
                    aviso("✉ Recordatorio de ejemplo\nToma tu medicación","",50,7500);
                };
            });
        }
    }
})();
