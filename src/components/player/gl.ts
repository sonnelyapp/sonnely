export function createProgram(
  gl: WebGLRenderingContext,
  vertex: string,
  fragment: string,
  /** In the order of their numbers */
  attributes: string[]
): WebGLProgram | null {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    // Goes away together with the program
    gl.deleteShader(shader)
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name))
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** Finds each uniform once */
export function uniformsOf<Name extends string>(gl: WebGLRenderingContext, program: WebGLProgram, names: Name[]) {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    Name,
    WebGLUniformLocation | null
  >
}
