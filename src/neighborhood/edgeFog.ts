import {type MeshBasicMaterial,type MeshStandardMaterial} from 'three';

/** Spatial haze hides the unmodelled street ends even when standing near them.
 * Unlike distance-only scene fog, this does not move the boundary with the camera.
 * Keep these limits aligned with street movement bounds; do not apply inside.
 */
export const STREET_EDGE_FOG={clearUntil:42,opaqueAt:59,color:'#d9e4df'};
export function installEdgeFog(material:MeshStandardMaterial|MeshBasicMaterial) {
  const enabled={value:1};
  const previous=material.onBeforeCompile;
  const previousProgramKey=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.edgeFogEnabled=enabled;
    shader.vertexShader='varying vec3 edgeFogPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nedgeFogPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader='varying vec3 edgeFogPosition;\nuniform float edgeFogEnabled;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      `#include <fog_fragment>\n#ifdef USE_FOG\nfloat avenueEnd=smoothstep(${STREET_EDGE_FOG.clearUntil.toFixed(1)},${STREET_EDGE_FOG.opaqueAt.toFixed(1)},abs(edgeFogPosition.x));\nfloat michiganEnd=smoothstep(17.0,32.0,edgeFogPosition.z)*(1.0-smoothstep(5.0,8.0,abs(edgeFogPosition.x+40.0)));\nfloat edgeHaze=max(avenueEnd,michiganEnd);\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,edgeHaze*edgeFogEnabled);\n#endif`);
  };
  material.customProgramCacheKey=()=>`${previousProgramKey}:neighborhood-edge-fog-v2`;
  return {setStreet:(street:boolean)=>{enabled.value=street?1:0;}};
}
