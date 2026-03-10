/**
 * =============================================================================
 * 🍌 FASHION AI AGENT - Browser Build
 * =============================================================================
 * 
 * Browser-compatible build (uses global fetch, no Node.js dependencies)
 * 
 * Usage in browser:
 * <script type="module">
 *   import { FashionAIAgent } from './browser.js';
 * </script>
 */

export { FashionAIAgent } from './src/FashionAIAgent.js';
export { DripRipper } from './src/DripRipper.js';
export { ImageGenerator } from './src/ImageGenerator.js';

// Default export
import { FashionAIAgent } from './src/FashionAIAgent.js';
export default FashionAIAgent;
