/*
 * validaciones.js — FleteTonelada
 *
 * Validación de formularios en el navegador y restricciones de interfaz:
 *   1. Revisa cada campo con las mismas reglas que aplica PHP y muestra el
 *      error debajo del campo, sin recargar la página.
 *   2. Restringe lo que se puede escribir: el PIN solo acepta dígitos y las
 *      placas se convierten a mayúsculas.
 *   3. Pide confirmación antes de acciones que no se pueden deshacer
 *      (formularios con el atributo data-confirmar).
 *   4. Desactiva el botón al enviar para evitar registros duplicados.
 *   5. Agrega el botón "Mostrar" a los campos de contraseña.
 *
 * PHP sigue siendo la validación definitiva: si el navegador tiene JavaScript
 * desactivado, el formulario funciona igual con la validación nativa de HTML.
 */
(() => {
    'use strict';

    const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const REGEX_PLACAS = /^[A-Z0-9 -]+$/;
    const REGEX_TELEFONO = /^\+?[0-9 ()-]+$/;
    const FORMULARIOS_EXCLUIDOS = ['cotizador-form']; // El cotizador tiene su propio script.

    /** Longitud en bytes, igual que strlen() de PHP (password_hash admite 72 bytes). */
    const bytes = (texto) => new TextEncoder().encode(texto).length;

    /** Fecha de hoy en formato AAAA-MM-DD según la hora local del usuario. */
    function fechaHoy() {
        const hoy = new Date();
        hoy.setMinutes(hoy.getMinutes() - hoy.getTimezoneOffset());
        return hoy.toISOString().slice(0, 10);
    }

    const campoDe = (formulario, nombre) => formulario.querySelector(`[name="${nombre}"]`);
    const valorDe = (formulario, nombre) => {
        const campo = campoDe(formulario, nombre);
        return campo ? campo.value.trim() : '';
    };

    /** Capacidad máxima del tipo de unidad elegido (data-capacidad en cada opción). */
    function capacidadSeleccionada(formulario) {
        const tipo = campoDe(formulario, 'tipo_unidad_id');
        const opcion = tipo && tipo.selectedOptions[0];
        const capacidad = opcion ? parseFloat(opcion.dataset.capacidad) : NaN;
        return Number.isFinite(capacidad) ? capacidad : 30;
    }

    function textoObligatorio(valor, maximo, mensajeVacio, mensajeLargo) {
        if (valor === '') return mensajeVacio;
        if (valor.length > maximo) return mensajeLargo;
        return '';
    }

    /*
     * Reglas por nombre de campo. Cada regla devuelve '' si el valor es válido
     * o el mensaje de error. Los límites coinciden con la validación de PHP.
     */
    const reglas = {
        nombre: (v) => textoObligatorio(v, 120, 'Escribe tu nombre.', 'El nombre no puede superar 120 caracteres.'),

        email: (v) => {
            if (v === '') return 'Escribe tu correo electrónico.';
            if (v.length > 190 || !REGEX_CORREO.test(v)) return 'Escribe un correo válido, por ejemplo nombre@empresa.com.';
            return '';
        },

        telefono: (v) => {
            if (v === '') return '';
            const digitos = v.replace(/\D/g, '').length;
            if (v.length > 20 || !REGEX_TELEFONO.test(v) || digitos < 10 || digitos > 15) {
                return 'Escribe un teléfono de al menos 10 dígitos; puedes usar espacios o guiones.';
            }
            return '';
        },

        empresa: (v) => (v.length > 150 ? 'El nombre de la empresa no puede superar 150 caracteres.' : ''),

        // En el login solo se pide que no esté vacía; en el registro se revisa la longitud.
        contrasena: (v, campo, formulario) => {
            const esRegistro = Boolean(campoDe(formulario, 'confirmar_contrasena'));
            if (campo.value === '') return 'Escribe tu contraseña.';
            if (esRegistro && (bytes(campo.value) < 8 || bytes(campo.value) > 72)) {
                return 'La contraseña debe tener entre 8 y 72 caracteres.';
            }
            return '';
        },

        contrasena_actual: (v, campo, formulario) => {
            const nueva = campoDe(formulario, 'contrasena_nueva');
            if (nueva && nueva.value !== '' && campo.value === '') {
                return 'Escribe tu contraseña actual para poder cambiarla.';
            }
            return '';
        },

        contrasena_nueva: (v, campo) => {
            if (campo.value === '') return '';
            if (bytes(campo.value) < 8 || bytes(campo.value) > 72) {
                return 'La nueva contraseña debe tener entre 8 y 72 caracteres.';
            }
            return '';
        },

        confirmar_contrasena: (v, campo, formulario) => {
            const original = campoDe(formulario, 'contrasena_nueva') || campoDe(formulario, 'contrasena');
            if (original && original.value !== campo.value) return 'Las contraseñas no coinciden.';
            return '';
        },

        origen_id: (v) => (v === '' ? 'Elige la ciudad de origen.' : ''),

        destino_id: (v, campo, formulario) => {
            if (v === '') return 'Elige la ciudad de destino.';
            if (v === valorDe(formulario, 'origen_id')) return 'El destino debe ser diferente del origen.';
            return '';
        },

        tipo_unidad_id: (v) => (v === '' ? 'Elige el tipo de unidad.' : ''),

        peso_ton: (v, campo, formulario) => {
            const peso = parseFloat(v);
            const capacidad = capacidadSeleccionada(formulario);
            if (v === '' || !Number.isFinite(peso) || peso <= 0) return 'Escribe el peso en toneladas, mayor que cero.';
            if (peso > capacidad) return `El peso no puede superar ${capacidad} toneladas para esta unidad.`;
            return '';
        },

        fecha_carga: (v) => {
            if (v === '') return 'Elige la fecha de carga.';
            if (v < fechaHoy()) return 'La fecha de carga debe ser hoy o una fecha futura.';
            return '';
        },

        dir_origen: (v) => textoObligatorio(v, 255, 'Escribe la dirección de recogida.', 'La dirección no puede superar 255 caracteres.'),
        dir_destino: (v) => textoObligatorio(v, 255, 'Escribe la dirección de entrega.', 'La dirección no puede superar 255 caracteres.'),
        descripcion: (v) => textoObligatorio(v, 5000, 'Describe la mercancía que se va a transportar.', 'La descripción no puede superar 5000 caracteres.'),

        placas: (v) => {
            if (v === '') return 'Escribe las placas de la unidad.';
            if (v.length > 20 || !REGEX_PLACAS.test(v)) return 'Las placas solo pueden tener letras, números, espacios o guiones.';
            return '';
        },

        anio: (v) => {
            const anio = Number(v);
            const maximo = new Date().getFullYear() + 1;
            if (v === '' || !Number.isInteger(anio) || anio < 1980 || anio > maximo) {
                return `Escribe un año entre 1980 y ${maximo}.`;
            }
            return '';
        },

        pin: (v) => (/^\d{6}$/.test(v) ? '' : 'El PIN debe tener exactamente 6 dígitos.'),

        estrellas: (v) => (v === '' ? 'Elige una calificación de 1 a 5 estrellas.' : ''),

        comentario: (v) => (v.length > 2000 ? 'El comentario no puede superar 2000 caracteres.' : ''),
    };

    // Si cambia un campo, también se vuelven a revisar los que dependen de él.
    const dependientes = {
        origen_id: ['destino_id'],
        tipo_unidad_id: ['peso_ton'],
        contrasena: ['confirmar_contrasena'],
        contrasena_nueva: ['confirmar_contrasena', 'contrasena_actual'],
    };

    /* ---------- Mensajes de error en pantalla ---------- */

    function elementoError(campo) {
        const idError = `error-${campo.id || campo.name}`;
        let mensaje = document.getElementById(idError);
        if (!mensaje) {
            mensaje = document.createElement('small');
            mensaje.id = idError;
            mensaje.className = 'campo-error';
            mensaje.setAttribute('aria-live', 'polite');
            const contenedor = campo.closest('.form-field') || campo.parentElement;
            contenedor.appendChild(mensaje);
            const descritoPor = campo.getAttribute('aria-describedby');
            campo.setAttribute('aria-describedby', descritoPor ? `${descritoPor} ${idError}` : idError);
        }
        return mensaje;
    }

    function mostrarResultado(campo, error) {
        const mensaje = elementoError(campo);
        mensaje.textContent = error;
        if (error) {
            campo.setAttribute('aria-invalid', 'true');
        } else {
            campo.removeAttribute('aria-invalid');
        }
    }

    /** Valida un campo, muestra el resultado y devuelve true si es válido. */
    function validarCampo(campo, formulario) {
        const regla = reglas[campo.name];
        if (!regla || campo.disabled) return true;
        const error = regla(campo.value.trim(), campo, formulario);
        mostrarResultado(campo, error);
        campo.dataset.revisado = '1';
        return error === '';
    }

    function camposConRegla(formulario) {
        return Array.from(formulario.elements).filter((campo) => campo.name && reglas[campo.name]);
    }

    /* ---------- Restricciones de escritura ---------- */

    function aplicarRestricciones(formulario) {
        const pin = campoDe(formulario, 'pin');
        if (pin) {
            pin.setAttribute('autocomplete', 'one-time-code');
            pin.addEventListener('input', () => {
                pin.value = pin.value.replace(/\D/g, '').slice(0, 6);
            });
        }

        const placas = campoDe(formulario, 'placas');
        if (placas) {
            placas.addEventListener('input', () => {
                const posicion = placas.selectionStart;
                placas.value = placas.value.toUpperCase();
                placas.setSelectionRange(posicion, posicion);
            });
        }

        const fecha = campoDe(formulario, 'fecha_carga');
        if (fecha && !fecha.min) fecha.min = fechaHoy();
    }

    /* ---------- Mostrar u ocultar contraseña ---------- */

    function agregarBotonMostrar(campo) {
        const envoltura = document.createElement('div');
        envoltura.className = 'campo-contrasena';
        campo.parentNode.insertBefore(envoltura, campo);
        envoltura.appendChild(campo);

        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'boton-mostrar';
        boton.textContent = 'Mostrar';
        boton.setAttribute('aria-pressed', 'false');
        boton.setAttribute('aria-label', 'Mostrar contraseña');
        envoltura.appendChild(boton);

        boton.addEventListener('click', () => {
            const visible = campo.type === 'text';
            campo.type = visible ? 'password' : 'text';
            boton.textContent = visible ? 'Mostrar' : 'Ocultar';
            boton.setAttribute('aria-pressed', String(!visible));
            boton.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
            campo.focus();
        });
    }

    /* ---------- Envío: validar, confirmar y evitar doble clic ---------- */

    function bloquearEnvio(formulario) {
        formulario.dataset.enviando = '1';
        formulario.querySelectorAll('button[type="submit"], button:not([type])').forEach((boton) => {
            boton.dataset.textoOriginal = boton.textContent;
            boton.textContent = 'Procesando…';
            boton.disabled = true;
        });
    }

    function desbloquearEnvio(formulario) {
        delete formulario.dataset.enviando;
        formulario.querySelectorAll('button[data-texto-original]').forEach((boton) => {
            boton.textContent = boton.dataset.textoOriginal;
            boton.disabled = false;
            delete boton.dataset.textoOriginal;
        });
    }

    function prepararFormulario(formulario) {
        if (FORMULARIOS_EXCLUIDOS.includes(formulario.id)) return;

        const campos = camposConRegla(formulario);
        const esPost = (formulario.getAttribute('method') || 'GET').toUpperCase() === 'POST';

        // Con JavaScript activo, los mensajes propios reemplazan los globos del navegador.
        if (campos.length) formulario.noValidate = true;

        aplicarRestricciones(formulario);

        // Si el usuario está presionando el botón de enviar, no se valida al salir del
        // campo: el mensaje movería el botón y el clic se perdería. El envío valida todo.
        let presionandoEnviar = false;
        formulario.addEventListener('pointerdown', (evento) => {
            if (evento.target.closest('button[type="submit"], button:not([type])')) {
                presionandoEnviar = true;
                window.setTimeout(() => { presionandoEnviar = false; }, 500);
            }
        });

        campos.forEach((campo) => {
            // Al salir del campo se revisa; mientras corrige un error, se revisa al escribir.
            campo.addEventListener('blur', () => {
                if (!presionandoEnviar) validarCampo(campo, formulario);
            });
            const alCambiar = () => {
                if (campo.dataset.revisado) validarCampo(campo, formulario);
                (dependientes[campo.name] || []).forEach((nombre) => {
                    const otro = campoDe(formulario, nombre);
                    if (otro && otro.dataset.revisado) validarCampo(otro, formulario);
                });
            };
            campo.addEventListener('input', alCambiar);
            campo.addEventListener('change', alCambiar);
        });

        formulario.addEventListener('submit', (evento) => {
            if (formulario.dataset.enviando) {
                evento.preventDefault();
                return;
            }

            const invalidos = campos.filter((campo) => !validarCampo(campo, formulario));
            if (invalidos.length) {
                evento.preventDefault();
                invalidos[0].focus();
                return;
            }

            const pregunta = formulario.dataset.confirmar;
            if (pregunta && !window.confirm(pregunta)) {
                evento.preventDefault();
                return;
            }

            if (esPost) bloquearEnvio(formulario);
        });
    }

    document.querySelectorAll('input[type="password"]').forEach(agregarBotonMostrar);
    document.querySelectorAll('form').forEach(prepararFormulario);

    // Si el usuario regresa con el botón "Atrás", los botones vuelven a funcionar.
    window.addEventListener('pageshow', (evento) => {
        if (evento.persisted) document.querySelectorAll('form[data-enviando]').forEach(desbloquearEnvio);
    });
})();
