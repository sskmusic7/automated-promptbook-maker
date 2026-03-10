/**
 * =============================================================================
 * 🍌 FASHION AI AGENT - CommonJS Entry Point
 * =============================================================================
 * 
 * CommonJS version for Node.js compatibility
 */

const { FashionAIAgent } = require('./src/FashionAIAgent.cjs');
const { DripRipper } = require('./src/DripRipper.cjs');
const { ImageGenerator } = require('./src/ImageGenerator.cjs');

module.exports = FashionAIAgent;
module.exports.FashionAIAgent = FashionAIAgent;
module.exports.DripRipper = DripRipper;
module.exports.ImageGenerator = ImageGenerator;
module.exports.default = FashionAIAgent;
