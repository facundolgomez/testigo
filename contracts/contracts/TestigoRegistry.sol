// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/// @title TestigoRegistry: sella la calidad del grano en la carga y la compara con el analisis del comprador.
/// @notice Ver SPEC-TECNICO.md seccion 4. Valores en enteros escalados x100; descuentos en basis points.
contract TestigoRegistry is AccessControl {
    bytes32 public constant OPERADOR_ROLE = keccak256("OPERADOR_ROLE");
    string public constant TABLA_VERSION = "TRIGO-SIMPL-v1";
    bool public constant TABLA_OFICIAL = false; // "a validar con la norma oficial"

    enum Origen {
        PROPIO,
        DECLARADO_POR_VENDEDOR
    }

    // Orden fijo de parametros (tambien es el orden de bits del bitmask):
    // 0 humedad, 1 granosPicados, 2 granosDanados, 3 materiasExtranas, 4 pesoHectolitrico
    struct Parametros {
        uint16 humedad;
        uint16 granosPicados;
        uint16 granosDanados;
        uint16 materiasExtranas;
        uint16 pesoHectolitrico;
    }

    struct Regla {
        uint16 base;
        uint16 paso;
        uint16 descuentoPorPaso; // bps
        uint16 tolerancia;
        bool menorEsPeor;
    }

    struct Muestra {
        bytes32 hashRegistro;
        bytes32 vendedorOrg;
        bytes32 compradorOrg; // 0x0 si el comprador no usa Testigo
        uint64 timestamp;
        Parametros vendedor;
        bool existe;
    }

    struct AnalisisComprador {
        bytes32 hashAnalisis;
        Parametros parametros;
        uint16 descuentoAplicado; // bps
        Origen origen;
        uint64 timestamp;
        bool existe;
    }

    struct Comparacion {
        uint16 descuentoSegunVendedor;
        uint16 descuentoSegunComprador;
        uint16 descuentoAplicado;
        uint8 fueraTolerancia; // bitmask
        bool descuentoExcesivo; // aplicado > segun comprador
        bool descuentoNoSustentado; // aplicado > segun vendedor
        bool conflicto;
    }

    // keccak256(bytes(id)) => ...
    mapping(bytes32 => Muestra) private muestras;
    mapping(bytes32 => AnalisisComprador) private analisisComprador;
    mapping(bytes32 => Comparacion) private comparaciones;
    mapping(bytes32 => bytes32[]) private expedientes;
    Regla[5] public reglas;

    event MuestraRegistrada(
        bytes32 indexed idHash,
        string id,
        bytes32 hashRegistro,
        bytes32 vendedorOrg,
        bytes32 compradorOrg,
        uint64 timestamp
    );
    event AnalisisCompradorRegistrado(
        bytes32 indexed idHash,
        bytes32 hashAnalisis,
        uint16 descuentoAplicado,
        Origen origen
    );
    event ComparacionRealizada(
        bytes32 indexed idHash,
        uint16 segunVendedor,
        uint16 segunComprador,
        uint16 aplicado,
        uint8 fueraTolerancia
    );
    event ConflictoDetectado(bytes32 indexed idHash, bool descuentoExcesivo, bool descuentoNoSustentado);
    event ExpedienteGenerado(bytes32 indexed idHash, bytes32 hashPdf);

    constructor(address operador) {
        _grantRole(DEFAULT_ADMIN_ROLE, operador);
        _grantRole(OPERADOR_ROLE, operador);

        // Tabla TRIGO-SIMPL-v1 (seccion 4.3): ilustrativa, a validar con la norma oficial.
        reglas[0] = Regla({base: 1400, paso: 10, descuentoPorPaso: 15, tolerancia: 20, menorEsPeor: false}); // humedad
        reglas[1] = Regla({base: 50, paso: 10, descuentoPorPaso: 50, tolerancia: 10, menorEsPeor: false}); // granos picados
        reglas[2] = Regla({base: 100, paso: 10, descuentoPorPaso: 10, tolerancia: 20, menorEsPeor: false}); // granos danados
        reglas[3] = Regla({base: 75, paso: 10, descuentoPorPaso: 10, tolerancia: 10, menorEsPeor: false}); // materias extranas
        reglas[4] = Regla({base: 7800, paso: 50, descuentoPorPaso: 25, tolerancia: 50, menorEsPeor: true}); // peso hectolitrico
    }

    // ------------------------------------------------------------------ escritura

    function registrarMuestra(
        string calldata id,
        bytes32 hashRegistro,
        bytes32 vendedorOrg,
        bytes32 compradorOrg,
        Parametros calldata p
    ) external onlyRole(OPERADOR_ROLE) {
        bytes32 idHash = keccak256(bytes(id));
        require(!muestras[idHash].existe, "MUESTRA_DUPLICADA");

        uint64 ahora = uint64(block.timestamp);
        muestras[idHash] = Muestra({
            hashRegistro: hashRegistro,
            vendedorOrg: vendedorOrg,
            compradorOrg: compradorOrg,
            timestamp: ahora,
            vendedor: p,
            existe: true
        });

        emit MuestraRegistrada(idHash, id, hashRegistro, vendedorOrg, compradorOrg, ahora);
    }

    function registrarAnalisisComprador(
        string calldata id,
        bytes32 hashAnalisis,
        Parametros calldata p,
        uint16 descuentoAplicado,
        Origen origen
    ) external onlyRole(OPERADOR_ROLE) {
        bytes32 idHash = keccak256(bytes(id));
        Muestra storage m = muestras[idHash];
        require(m.existe, "MUESTRA_INEXISTENTE");
        require(!analisisComprador[idHash].existe, "ANALISIS_DUPLICADO");

        analisisComprador[idHash] = AnalisisComprador({
            hashAnalisis: hashAnalisis,
            parametros: p,
            descuentoAplicado: descuentoAplicado,
            origen: origen,
            timestamp: uint64(block.timestamp),
            existe: true
        });
        emit AnalisisCompradorRegistrado(idHash, hashAnalisis, descuentoAplicado, origen);

        // Comparacion en la misma transaccion.
        (uint16 segunVendedor, ) = calcularDescuento(m.vendedor);
        (uint16 segunComprador, ) = calcularDescuento(p);
        uint8 fuera = _fueraTolerancia(m.vendedor, p);

        bool excesivo = descuentoAplicado > segunComprador;
        bool noSustentado = descuentoAplicado > segunVendedor;
        bool conflicto = excesivo || noSustentado || fuera != 0;

        comparaciones[idHash] = Comparacion({
            descuentoSegunVendedor: segunVendedor,
            descuentoSegunComprador: segunComprador,
            descuentoAplicado: descuentoAplicado,
            fueraTolerancia: fuera,
            descuentoExcesivo: excesivo,
            descuentoNoSustentado: noSustentado,
            conflicto: conflicto
        });

        emit ComparacionRealizada(idHash, segunVendedor, segunComprador, descuentoAplicado, fuera);
        if (conflicto) emit ConflictoDetectado(idHash, excesivo, noSustentado);
    }

    /// @notice Stretch: ancla el hash del expediente imprimible.
    function registrarExpediente(string calldata id, bytes32 hashPdf) external onlyRole(OPERADOR_ROLE) {
        bytes32 idHash = keccak256(bytes(id));
        require(muestras[idHash].existe, "MUESTRA_INEXISTENTE");
        expedientes[idHash].push(hashPdf);
        emit ExpedienteGenerado(idHash, hashPdf);
    }

    // ------------------------------------------------------------------ lectura

    function calcularDescuento(Parametros memory p) public view returns (uint16 total, uint16[5] memory porParametro) {
        uint16[5] memory v = _aArray(p);
        uint256 suma;
        for (uint256 i = 0; i < 5; i++) {
            Regla memory r = reglas[i];
            uint256 exceso;
            if (r.menorEsPeor) {
                exceso = v[i] < r.base ? r.base - v[i] : 0;
            } else {
                exceso = v[i] > r.base ? v[i] - r.base : 0;
            }
            uint256 pasos = (exceso + r.paso - 1) / r.paso; // division entera con techo
            uint256 desc = pasos * r.descuentoPorPaso;
            require(desc <= type(uint16).max, "DESCUENTO_FUERA_DE_RANGO");
            porParametro[i] = uint16(desc);
            suma += desc;
        }
        require(suma <= type(uint16).max, "DESCUENTO_FUERA_DE_RANGO");
        total = uint16(suma);
    }

    function getMuestra(string calldata id) external view returns (Muestra memory) {
        return muestras[keccak256(bytes(id))];
    }

    function getAnalisisComprador(string calldata id) external view returns (AnalisisComprador memory) {
        return analisisComprador[keccak256(bytes(id))];
    }

    function getComparacion(string calldata id) external view returns (Comparacion memory) {
        return comparaciones[keccak256(bytes(id))];
    }

    function getExpedientes(string calldata id) external view returns (bytes32[] memory) {
        return expedientes[keccak256(bytes(id))];
    }

    function verificarHash(string calldata id, bytes32 hashCalculado) external view returns (bool) {
        Muestra storage m = muestras[keccak256(bytes(id))];
        return m.existe && m.hashRegistro == hashCalculado;
    }

    // ------------------------------------------------------------------ internas

    function _aArray(Parametros memory p) private pure returns (uint16[5] memory v) {
        v[0] = p.humedad;
        v[1] = p.granosPicados;
        v[2] = p.granosDanados;
        v[3] = p.materiasExtranas;
        v[4] = p.pesoHectolitrico;
    }

    function _fueraTolerancia(Parametros memory a, Parametros memory b) private view returns (uint8 bits) {
        uint16[5] memory va = _aArray(a);
        uint16[5] memory vb = _aArray(b);
        for (uint256 i = 0; i < 5; i++) {
            uint16 dif = va[i] > vb[i] ? va[i] - vb[i] : vb[i] - va[i];
            if (dif > reglas[i].tolerancia) bits |= uint8(1 << i);
        }
    }
}
