"use client";

import { useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Segmento {
  contenido: string;
  resaltar: boolean;
}

interface Resultado {
  segmentos: Segmento[];
  coincidencias: string[];
}

interface Validacion {
  esValida: boolean;
  mensaje?: string;
}

const cuantificadores = new Set(["*", "+", "?"]);
const secuenciasPermitidas = new Set([
  "d",
  "D",
  "w",
  "W",
  "s",
  "S",
  "t",
  "n",
  "r",
  "\\",
  ".",
  "*",
  "+",
  "?",
  "|",
  "(",
  ")",
  "[",
  "]",
]);

function validarExpresion(expresion: string): Validacion {
  if (!expresion.trim()) {
    return {
      esValida: false,
      mensaje: "Escribe una expresión regular para comenzar.",
    };
  }

  let parenAbiertos = 0;
  let corchetesAbiertos = 0;
  let escapePendiente = false;
  let dentroDeClase = false;
  let claseTieneContenido = false;
  let indiceInicioClase = -1;
  let tokenAnterior: "inicio" | "literal" | "operador" | "apertura" = "inicio";

  for (let i = 0; i < expresion.length; i++) {
    const char = expresion[i];
    const siguiente = expresion[i + 1];

    if (escapePendiente) {
      if (!secuenciasPermitidas.has(char)) {
        return {
          esValida: false,
          mensaje: `Secuencia de escape no reconocida: \\${char ?? ""}.`,
        };
      }
      escapePendiente = false;
      if (dentroDeClase) {
        if (!(char === "^" && indiceInicioClase + 1 === i)) {
          claseTieneContenido = true;
        }
      } else {
        tokenAnterior = "literal";
      }
      continue;
    }

    if (char === "\\") {
      escapePendiente = true;
      continue;
    }

    if (dentroDeClase) {
      if (char === "]") {
        if (!claseTieneContenido) {
          return {
            esValida: false,
            mensaje: "La clase de caracteres no puede estar vacía.",
          };
        }
        dentroDeClase = false;
        corchetesAbiertos--;
        indiceInicioClase = -1;
        tokenAnterior = "literal";
        continue;
      }

      if (!(char === "^" && indiceInicioClase + 1 === i)) {
        claseTieneContenido = true;
      }
      continue;
    }

    if (char === "[") {
      dentroDeClase = true;
      claseTieneContenido = false;
      corchetesAbiertos++;
      indiceInicioClase = i;
      tokenAnterior = "apertura";
      continue;
    }

    if (char === "]") {
      return {
        esValida: false,
        mensaje: "Corchete de cierre sin apertura.",
      };
    }

    if (char === "(") {
      parenAbiertos++;
      tokenAnterior = "apertura";
      continue;
    }

    if (char === ")") {
      if (parenAbiertos === 0) {
        return {
          esValida: false,
          mensaje: "Paréntesis de cierre sin apertura.",
        };
      }
      parenAbiertos--;
      tokenAnterior = "literal";
      continue;
    }

    if (char === "|") {
      if (tokenAnterior !== "literal") {
        return {
          esValida: false,
          mensaje: "El operador | requiere texto válido a ambos lados.",
        };
      }
      tokenAnterior = "operador";
      continue;
    }

    if (cuantificadores.has(char)) {
      if (tokenAnterior !== "literal") {
        return {
          esValida: false,
          mensaje: "Cuantificador en posición inválida.",
        };
      }
      tokenAnterior = "operador";
      if (cuantificadores.has(siguiente ?? "")) {
        return {
          esValida: false,
          mensaje: "No se permiten cuantificadores consecutivos.",
        };
      }
      continue;
    }

    tokenAnterior = "literal";
  }

  if (escapePendiente) {
    return {
      esValida: false,
      mensaje: "Hay un escape sin carácter siguiente.",
    };
  }

  if (parenAbiertos > 0) {
    return {
      esValida: false,
      mensaje: "Paréntesis sin cerrar.",
    };
  }

  if (corchetesAbiertos > 0 || dentroDeClase) {
    return {
      esValida: false,
      mensaje: "Corchetes sin cerrar.",
    };
  }

  if (tokenAnterior === "operador") {
    return {
      esValida: false,
      mensaje: "La expresión no puede terminar con un operador.",
    };
  }

  try {
    // Validación final con el motor de JavaScript para detectar otros errores.
    new RegExp(expresion);
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "Error desconocido.";
    return {
      esValida: false,
      mensaje: `El motor de expresiones regulares reportó un error: ${mensaje}.`,
    };
  }

  return { esValida: true };
}

function construirResultado(texto: string, expresion: string): Resultado {
  const regex = new RegExp(expresion, "gm");
  const segmentos: Segmento[] = [];
  const coincidencias: string[] = [];

  let ultimoIndice = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(texto)) !== null) {
    const inicio = match.index;
    const fin = inicio + match[0].length;

    if (match[0] === "") {
      regex.lastIndex++;
      continue;
    }

    if (inicio > ultimoIndice) {
      segmentos.push({
        contenido: texto.slice(ultimoIndice, inicio),
        resaltar: false,
      });
    }

    segmentos.push({ contenido: match[0], resaltar: true });
    coincidencias.push(match[0]);
    ultimoIndice = fin;
  }

  if (ultimoIndice < texto.length) {
    segmentos.push({
      contenido: texto.slice(ultimoIndice),
      resaltar: false,
    });
  }

  if (segmentos.length === 0) {
    segmentos.push({ contenido: texto, resaltar: false });
  }

  return { segmentos, coincidencias };
}

export default function Home() {
  const [expresion, setExpresion] = useState("(\\d+)");
  const [texto, setTexto] = useState(
    [
      "Hoy es 03/09/2025 y tenemos clase.",
      "Los alumnos 123 y 456 llegaron temprano.",
      "El salón B-201 estaba listo.",
      "La evaluación final será el 15/12/2025.",
      "Recuerda repasar los temas de expresiones regulares.",
    ].join("\n")
  );
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [textoProcesado, setTextoProcesado] = useState(false);

  const totalLineas = useMemo(() => texto.split(/\r?\n/).length, [texto]);

  const ejecutarValidacion = () => {
    const validacion = validarExpresion(expresion);

    if (!validacion.esValida) {
      setMensajeError(validacion.mensaje ?? "Expresión inválida.");
      setResultado(null);
      setTextoProcesado(false);
      return;
    }

    try {
      const evaluacion = construirResultado(texto, expresion);
      setResultado(evaluacion);
      setMensajeError(null);
      setTextoProcesado(true);
    } catch (error) {
      const mensaje =
        error instanceof Error ? error.message : "Error desconocido.";
      setMensajeError(`No se pudo evaluar la expresión: ${mensaje}.`);
      setResultado(null);
      setTextoProcesado(false);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            REGLAB | Validador de Expresiones Regulares
          </h1>
          <p className="text-muted-foreground">
            Comprueba si tu expresión regular es válida y visualiza las
            coincidencias resaltadas directamente sobre el texto.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Configuración</CardTitle>
            <CardDescription>
              Ingresa la expresión regular y el texto sobre el que deseas
              realizar la búsqueda.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="regex">Expresión regular</Label>
                <Input
                  id="regex"
                  value={expresion}
                  onChange={(event) => setExpresion(event.target.value)}
                  placeholder="Ejemplo: \\d+"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="texto">
                  Texto de prueba <span className="text-muted-foreground">(admite varias líneas)</span>
                </Label>
                <Textarea
                  id="texto"
                  value={texto}
                  onChange={(event) => setTexto(event.target.value)}
                  rows={8}
                  placeholder="Pega aquí al menos cinco líneas de texto."
                />
                <p className="text-xs text-muted-foreground">
                  Líneas detectadas: {totalLineas}.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Button type="button" onClick={ejecutarValidacion}>
                Analizar
              </Button>
              <p className="text-sm text-muted-foreground">
                Operadores admitidos: ., *, +, ?, |, (), [], \d, \w, \s, ^.
              </p>
            </div>
            {mensajeError && (
              <Alert variant="destructive">
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{mensajeError}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {textoProcesado && resultado && (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle>Texto con coincidencias</CardTitle>
                <CardDescription>
                  Las coincidencias se resaltan automáticamente en amarillo.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border bg-muted/30 p-4 text-sm leading-relaxed">
                  <p className="whitespace-pre-wrap">
                    {resultado.segmentos.map((segmento, index) =>
                      segmento.resaltar ? (
                        <mark
                          key={`${segmento.contenido}-${index}`}
                          className="rounded bg-yellow-200 px-1 text-foreground"
                        >
                          {segmento.contenido}
                        </mark>
                      ) : (
                        <span key={index}>{segmento.contenido}</span>
                      )
                    )}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Coincidencias encontradas</CardTitle>
                <CardDescription>
                  Lista en el orden en que aparecen dentro del texto.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {resultado.coincidencias.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {resultado.coincidencias.map((match, index) => (
                      <Badge key={`${match}-${index}`} variant="secondary">
                        {match}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No se encontraron coincidencias para la expresión regular
                    proporcionada.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
         <Label htmlFor="regex">Autor: Carlos Hugo Escobar Gómez para el curso de Lenguajes Formales y Automatas impartido por Ing. Jorge Tello </Label>
         <p className="text-muted-foreground">
           Tech Stach = [Next.js, TypeScript, React, TailwindCSS, shadcn/ui].
         </p>
      </section>
    </main>
  );
}
