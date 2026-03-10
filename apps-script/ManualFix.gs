/**
 * Manual fix to save the extracted prompts from batch_2026-01-28_021012
 * Run this once to create the prompt.txt files
 */
function manuallyFixBatch() {
  const prompts = [
    {
      promptFolderId: "1I3jL0m7NBOjh0SjzxkwewmldCzl-ja7Q",
      promptFolderName: "prompt_003",
      extractedPrompt: "Two young adult women, 20s-30s, one with a tan skin tone and curvy build on the left, and the other with a darker brown skin tone and slender build on the right. The woman on the left wears a deep burgundy full-length body-hugging evening gown with thin spaghetti straps, a deep V-neckline, and ruched detailing on the back, made of a smooth stretch-knit fabric, paired with large intricate gold-toned dangle earrings and a delicate silver bracelet. The woman on the right wears a plain black full-length form-fitting spaghetti strap evening gown made of a similar smooth stretch-knit fabric, complemented by multiple gold-toned rings on her right hand. Both feature full glam makeup with defined brows, winged eyeliner, and nude lips. The woman on the left's long dark brown hair with caramel highlights is styled in a half-up, half-down cascading wave with laid baby hairs, while the woman on the right has long, straight dark brown hair parted down the middle. They are captured leaning close to each other, heads tilted slightly back, with puckered lips in a playful, affectionate kissing gesture, exuding a confident and celebratory mood. The scene is an indoor party space with a prominent organic balloon arch in shades of red, burgundy, and black, adorned with red ribbons, a partially visible neon 'Birthday' sign, and a background detail of a red velvet-draped table with a white frosted cake. The image is captured with a raw iPhone aesthetic, high-resolution mobile photography, and warm, inviting artificial lighting, in a vertical composition.",
      success: true
    },
    {
      promptFolderId: "1wm-BE7qTni65GE2mgeJsBZ8NWp3WJeCw",
      promptFolderName: "prompt_002",
      extractedPrompt: "A confident, beautiful female in her late 20s with an olive skin tone and slender yet curvy physique, sitting comfortably. She wears a triangle bikini top with a distinct brown, beige, and black abstract wave-like pattern, paired with solid dark brown, tie-side Brazilian style bikini bottoms. Accessories include small stud earrings, subtle belly button piercing, dark oval sunglasses pushed up onto her head, and a light blue wristband on her left wrist. Her feet are bare with a classic French tip pedicure. Her long, dark brown hair with subtle lighter highlights is styled in loose, natural waves, cascading over her shoulders. Her makeup is natural and radiant, featuring defined brows, subtle eyeliner, and a light, glossy lip. She is posed relaxed on a white cushioned outdoor sofa with a beige throw pillow, her left arm resting on the cushion, right hand gently touching her wavy hair, with her legs crossed and slightly bent. Her gaze is soft and direct at the camera, conveying a confident and serene attitude. The setting is an outdoor luxury resort or hotel by a pool, with palm trees and modern architecture visible in the background, bathed in warm, golden hour sunlight creating soft shadows. The photography style is a high-resolution, candid \"raw iPhone aesthetic\" with natural lighting and a slightly warm color grade.",
      success: true
    }
  ];
  
  prompts.forEach(prompt => {
    const folder = DriveApp.getFolderById(prompt.promptFolderId);
    folder.createFile('prompt.txt', prompt.extractedPrompt);
    Logger.log('Created prompt.txt for ' + prompt.promptFolderName);
  });
  
  Logger.log('Done! Check your folders now.');
}
