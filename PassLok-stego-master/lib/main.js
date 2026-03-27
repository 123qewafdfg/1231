//to load a file into the main box
function loadFileAsURL(){
	var fileToLoad = mainFile.files[0],
		fileReader = new FileReader();
	fileReader.onload = function(fileLoadedEvent){
		var fileName = fileToLoad.name,
			URLFromFileLoaded = fileLoadedEvent.target.result;

		if(fileToLoad.type.slice(0,4) == "text"){
			if(URLFromFileLoaded.slice(0,2) == '==' && URLFromFileLoaded.slice(-2) == '=='){
				mainBox.innerHTML += decryptSanitizer('<a download="' + fileName + '" href="data:,' + URLFromFileLoaded + '">' + fileName + '</a>')	//filter before adding to the DOM
			}else{
				mainBox.innerHTML += DOMPurify.sanitize('<br>' + URLFromFileLoaded.replace(/  /g,' &nbsp;'))
			}
		}else{
			imageListBox.innerHTML += decryptSanitizer('<div class="file-list-item"><a download="' + fileName + '" href="' + URLFromFileLoaded.replace(/=+$/,'') + '"><span class="file-icon">📄</span> ' + fileName + '</a></div>')
		}
		mainFile.type = '';
        mainFile.type = 'file'            //reset file input
	}
	if(fileToLoad.type.slice(0,4) == "text"){
		fileReader.readAsText(fileToLoad, "UTF-8");
		imageMsg.textContent = '这是文件的内容: ' + fileToLoad.name
	}else{
		fileReader.readAsDataURL(fileToLoad, "UTF-8");
		imageMsg.textContent = '文件 ' + fileToLoad.name + ' 已以编码形式加载'
	}
}

//to load an image into the main box
function loadImage(){
	var fileToLoad = imgFile.files[0],
		fileReader = new FileReader();

	fileReader.onload = function(fileLoadedEvent){
		var URLFromFileLoaded = fileLoadedEvent.target.result;
		if(URLFromFileLoaded.slice(0,10) != 'data:image'){
			imageMsg.textContent = '此文件不是可识别的图像类型';
			return
		}
		imageListBox.innerHTML += DOMPurify.sanitize('<div class="image-list-item"><img src="' + URLFromFileLoaded.replace(/=+$/,'') + '"><span class="image-filename">' + fileToLoad.name + '</span></div>');
		imgFile.type = '';
        imgFile.type = 'file'            //reset file input
	}
	fileReader.readAsDataURL(fileToLoad, "UTF-8");
}

// load image for hiding text
var importImage = function(e) {
    var file = e.target.files[0];
    var reader = new FileReader();
    reader.onload = function(event) {
        // set the preview
        document.getElementById('previewContainer').style.display = 'block';
        document.getElementById('preview').src = event.target.result;
        document.getElementById('previewFilename').textContent = file.name;
    }
    reader.readAsDataURL(file);
	preview.onload = function(){updateCapacity()}
}

//show how much text can be hidden in the image
function updateCapacity(){
	var combinedContent = getCombinedContent();
	var	textSize = b64EncodeUnicode(combinedContent).replace(/=+$/,'').length * 6;							//text size in bits

	imageMsg.innerHTML = '<span class="blink">PROCESSING</span>';				//Get blinking message started
	setTimeout(function(){																				//give it 2 seconds to complete
		if(imageMsg.textContent == 'PROCESSING') imageMsg.textContent = '计算容量时出错，但图像仍然可用'
	},2000)	

setTimeout(function(){
	//start measuring png capacity. Subtract 4 bits used to encode k, 48 for the end marker
	var shadowCanvas = document.createElement('canvas'),
		shadowCtx = shadowCanvas.getContext('2d');
	shadowCanvas.style.display = 'none';

	shadowCanvas.width = preview.naturalWidth;
	shadowCanvas.height = preview.naturalHeight;
	shadowCtx.drawImage(preview, 0, 0, shadowCanvas.width, shadowCanvas.height);
	
	var imageData = shadowCtx.getImageData(0, 0, shadowCanvas.width, shadowCanvas.height),
		opaquePixels = 0;
	for(var i = 3; i < imageData.data.length; i += 4){				//look at alpha channel values
		if(imageData.data[i] == 255) opaquePixels++					//use pixels with full opacity only
	}
	var pngBits = opaquePixels * 3 - 270;								//4 bits used to encode k, 48 for the end marker, 218 buffer for second message

	//now measure jpeg capacity
	if(document.getElementById('preview').src.slice(11,15) == 'jpeg'){					//true jpeg capacity calculation
		var lumaCoefficients = [],
			count = 0;
		jsSteg.getCoefficients(document.getElementById('preview').src, function(coefficients){
			var subSampling = 1;
			for(var index = 1; index <= 3; index++){						//first luma, then chroma channels, index 0 is always empty
				lumaCoefficients = coefficients[index];
				if(lumaCoefficients){
					if(index != 1) subSampling = Math.floor(coefficients[1].length / lumaCoefficients.length);
	 	 			for (var i = 0; i < lumaCoefficients.length; i++) {
						for (var j = 0; j < 64; j++) {
							if(lumaCoefficients[i][j] != 0) count += subSampling		//if subsampled, multiply the count since it won't be upon re-encoding
   	 					}
					}
					if(index == 1) var firstCount = count
				}else{
					count += firstCount													//repeat count if the channel appears not to exist (bug in js-steg)
				}
			}
			var jpgBits = Math.floor(count - 270);
				
				// Convert bits to MB
				var pngMB = (pngBits / (8 * 1024 * 1024)).toFixed(2);
				var jpgMB = (jpgBits / (8 * 1024 * 1024)).toFixed(2);

				imageMsg.textContent = '此图像可以隐藏 ' + pngMB + 'MB 作为 PNG，' + jpgMB + 'MB 作为 JPG。框中包含 ' + textSize + ' 位（压缩前）'
		})
	}else{															//no jpeg, so estimate capacity for a normal image
		var jpgBits = Math.floor(pngBits / 20);
		
		// Convert bits to MB
		var pngMB = (pngBits / (8 * 1024 * 1024)).toFixed(2);
		var jpgMB = (jpgBits / (8 * 1024 * 1024)).toFixed(2);

		imageMsg.textContent = '此图像可以隐藏 ' + pngMB + 'MB 作为 PNG，至少 ' + jpgMB + 'MB 作为 JPG。框中包含 ' + textSize + ' 位（压缩前）'
	}
},30)					//end of timeout
}

var base64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

//UTF8 to base64 and back, from Mozilla Foundation
function b64EncodeUnicode(str) {
    return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function(match, p1) {
        return String.fromCharCode('0x' + p1);
    }));
}

function b64DecodeUnicode(str) {
    return decodeURIComponent(atob(str).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
}

//retrieves base64 string from binary array. No error checking
function fromBin(input){
	var length = input.length - (input.length % 6),
		output = new Array(length / 6),
		index = 0;
	
	for(var i = 0; i < length; i = i+6) {
		index = 0;
		for(var j = 0; j < 6; j++){
			index = 2 * index + input[i+j]
		}
		output[i / 6] = base64.charAt(index)
    }
	return output.join('')
}

//makes the binary equivalent (array) of a base64 string. No error checking
function toBin(input){
	var output = new Array(input.length * 6),
		code = 0,
		digit = 0,
		divider = 32;
	
    for(var i = 0; i < input.length; i++) {
		code = base64.indexOf(input.charAt(i));
		divider = 32;
		for(var j = 0; j < 5; j++){
			digit = code >= divider ? 1 : 0;
			code -= digit * divider;
			divider = divider / 2;
			output[6 * i + j] = digit
		}
		output[6 * i + 5] = code;
    }
	return output
}

// 获取合并内容（图片列表 + 文本框）
function getCombinedContent() {
	var imageContent = imageListBox.innerHTML.trim();
	var textContent = mainBox.innerHTML.trim();
	var combined = '';
	
	if(imageContent) {
		combined += '<div class="stego-image-section">' + imageContent + '</div>';
	}
	if(textContent) {
		combined += '<div class="stego-text-section">' + textContent + '</div>';
	}
	
	return combined;
}

// 存储处理后的图像数据
var processedImageData = null;
var processedImageFilename = 'stego-image.png';

// 启用下载按钮
function enableDownload() {
    downloadBtn.disabled = false;
}

// 禁用下载按钮
function disableDownload() {
    downloadBtn.disabled = true;
    processedImageData = null;
}

// 下载处理后的图像
function downloadProcessedImage() {
    if (!processedImageData) {
        imageMsg.textContent = '没有可下载的图像';
        return;
    }
    
    var link = document.createElement('a');
    link.href = processedImageData;
    link.download = processedImageFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

//function to append data to image file tail
function appendToFileTail(){    
    var text = getCombinedContent();

    if(!text){        
        imageMsg.textContent = '没有要隐藏的内容';
        throw("box empty of content")
    }
    if(preview.src.length < 100){                                                                             
        imageMsg.textContent = '请在点击此按钮前加载图像';
        throw("no image loaded")
    }
    imageMsg.innerHTML = '<span class="blink">PROCESSING</span>';                //Get blinking message started
    
    if(compressedMode.checked){        
        var encodedText = LZString.compressToBase64(text).replace(/=+$/,'')
    }else{        
        var encodedText = b64EncodeUnicode(text).replace(/=+$/,'')
    }
    
    var pwdArray = imagePwd.value.split('|');                                                                 //in case there is a hidden message and password
    var password = pwdArray[0];
    
    // Add password protection if provided
    if(password){
        encodedText = password + '|' + encodedText;
    }
    
    // Create a marker to identify the start of our hidden data
    var marker = "PASSLOK_STEGO_TAIL";
    var dataToAppend = marker + encodedText + marker;
    
    // Convert data to bytes
    var encoder = new TextEncoder();
    var dataBytes = encoder.encode(dataToAppend);
    
    // Fetch the image as blob
    fetch(preview.src)
        .then(response => {
            var contentType = response.headers.get('content-type');
            return response.blob().then(blob => ({ blob, contentType }));
        })
        .then(({ blob, contentType }) => {
            return blob.arrayBuffer().then(arrayBuffer => ({ arrayBuffer, contentType }));
        })
        .then(({ arrayBuffer, contentType }) => {
            // Create a new array buffer that includes both the original image and our hidden data
            var newBuffer = new ArrayBuffer(arrayBuffer.byteLength + dataBytes.length);
            var newUint8Array = new Uint8Array(newBuffer);
            
            // Copy original image data
            newUint8Array.set(new Uint8Array(arrayBuffer), 0);
            
            // Append our hidden data
            newUint8Array.set(dataBytes, arrayBuffer.byteLength);
            
            // Create a new blob from the combined data
            var newBlob = new Blob([newUint8Array], {type: contentType});
            
            // Create a URL for the new blob
            var newUrl = URL.createObjectURL(newBlob);
            
            // Update the preview with the new image
            preview.src = newUrl;
            
            // Store the image data for download
            processedImageData = newUrl;
            processedImageFilename = 'stego-image-tail.' + (contentType.includes('png') ? 'png' : 'jpg');
            
            // Enable download button
            enableDownload();
            
            // Show success message
            imageMsg.textContent = '数据已追加到图像文件尾。点击下载按钮保存图像。';
            
            // Clear password field
            imagePwd.value = '';
        })
        .catch(error => {
            console.error('Error appending data:', error);
            imageMsg.textContent = '追加数据时出错: ' + error.message;
        });
}

//function to encode mainBox into the image
function encode(){
	var text = getCombinedContent();
	var isPNG = this.id == 'encodePNGBtn';

	if(!text){
		imageMsg.textContent = '没有要隐藏的内容';
		throw("box empty of content")
	}
	if(preview.src.length < 100){																			//no image loaded
		imageMsg.textContent = '请在点击此按钮前加载图像';
		throw("no image loaded")
	}
	imageMsg.innerHTML = '<span class="blink">PROCESSING</span>';				//Get blinking message started
	
	if(compressedMode.checked){
		var array2embed = toBin(LZString.compressToBase64(text).replace(/=+$/,''))
	}else{
		var array2embed = toBin(b64EncodeUnicode(text).replace(/=+$/,''))
	}
	
	var pwdArray = imagePwd.value.split('|'); 														//in case there is a hidden message and password
	
	var iter = smartPwdMode.checked && pwdArray[0] ? keyStrength(pwdArray[0],false) : 0;
	
	if(pwdArray[1]) var iter2 = smartPwdMode.checked ? keyStrength(pwdArray[1],false) : 0;		//for hidden message
	if(pwdArray[2]){
		if(compressedMode.checked){
			var array2embed2 = toBin(LZString.compressToBase64(pwdArray[2]).replace(/=+$/,''))
		}else{
			var array2embed2 = toBin(b64EncodeUnicode(pwdArray[2]).replace(/=+$/,''))
		}
	}
	
	function onEncodingComplete(msg) {
		imagePwd.value = '';
		if(msg) {
			imageMsg.textContent = msg;
			return;
		}
		
		// Store the image data for download
		processedImageData = preview.src;
		processedImageFilename = 'stego-image.' + (isPNG ? 'png' : 'jpg');
		
		// Enable download button
		enableDownload();
		
		// Update message
		imageMsg.textContent = '数据已隐藏在图像中。点击下载按钮保存图像。';
	}
	
	if(isPNG){
		setTimeout(function(){
			encodePNG(preview,array2embed,pwdArray[0],onEncodingComplete,
			false,iter,															//iter: add extra computations for weak Passwords; false: add extra noise even if compressed
			array2embed2,pwdArray[1],iter2										//for hidden message, if any
			);
			imagePwd.value = ''
		},10)
	}else{
		setTimeout(function(){
			encodeJPG(preview,array2embed,pwdArray[0],onEncodingComplete,
			false,iter,
			array2embed2,pwdArray[1],iter2
			);
			imagePwd.value = ''
		},10)
	}
}

// 处理提取的内容，分离图片和文本
function processExtractedContent(content, isDecodeScreen) {
	var imageListBoxTarget = isDecodeScreen ? null : imageListBox; // 只有嵌入屏幕有图片列表
	var boxElement = isDecodeScreen ? mainBoxDecode : mainBox;
	
	// 尝试解析分离的内容
	var tempDiv = document.createElement('div');
	tempDiv.innerHTML = content;
	
	var imageSection = tempDiv.querySelector('.stego-image-section');
	var textSection = tempDiv.querySelector('.stego-text-section');
	
	if(imageSection || textSection) {
		// 有分离的内容
		if(imageListBoxTarget && imageSection) {
			imageListBoxTarget.innerHTML = imageSection.innerHTML;
		}
		if(textSection) {
			boxElement.innerHTML = textSection.innerHTML;
		} else if(imageSection && !imageListBoxTarget) {
			// 解码屏幕，直接显示所有内容
			boxElement.innerHTML = content;
		}
	} else {
		// 没有分离的内容，直接显示
		boxElement.innerHTML = content;
	}
}

//extract text from the image
function decode(){  
	// Determine which screen's elements to use
	var isDecodeScreen = decodeScr.style.display !== 'none';
	var msgElement = isDecodeScreen ? imageMsgDecode : imageMsg;
	var pwdElement = isDecodeScreen ? imagePwdDecode : imagePwd;
	var boxElement = isDecodeScreen ? mainBoxDecode : mainBox;
	var previewElement = isDecodeScreen ? previewDecode : preview;
	var compressedElement = isDecodeScreen ? compressedModeDecode : compressedMode;
	var smartPwdElement = isDecodeScreen ? smartPwdModeDecode : smartPwdMode;

	msgElement.innerHTML = '<span class="blink">PROCESSING</span>';                //Get blinking message started

	var pwdArray = pwdElement.value.split('|');                                      //in case there is a hidden message and password

	// First check for file tail steganography
	checkFileTailStego(previewElement, pwdArray[0], compressedElement.checked, function(tailData, tailMsg){
		if(tailMsg && tailMsg.slice(0,6) == 'Reveal'){
			processExtractedContent(decryptSanitizer(tailData), isDecodeScreen);
			msgElement.textContent = '从文件尾提取成功';
			boxElement.focus();
			pwdElement.value = '';
			return;
		}
		
		// If no file tail data found, try regular steganography
		var iter = smartPwdElement.checked && pwdArray[0] ? keyStrength(pwdArray[0],false) : 0;

		if(pwdArray[1]) var iter2 = smartPwdElement.checked ? keyStrength(pwdArray[1],false) : 0;        //for hidden message

		setTimeout(function(){
			decodeImage(previewElement,pwdArray[0],function(textBin,msg){
				var content;
				if(compressedElement.checked){
					content = decryptSanitizer(LZString.decompressFromBase64(fromBin(textBin)))
				}else{
					content = decryptSanitizer(b64DecodeUnicode(fromBin(textBin)))                                //binary output turned to base64 first, then into UTF8 text
				}
				processExtractedContent(content, isDecodeScreen);
				if(msg && msg.slice(0,6) == 'Reveal'){
					msg = 'Reveal successful';
					boxElement.focus()
				}else{
					pwdElement.focus()
				}
				pwdElement.value = '';
				msgElement.textContent = msg
				},
				false,iter,
				
				pwdArray[1],function(textBin,msg){                                                            //for hidden message
				if(compressedElement.checked){
					msgElement.innerHTML = decryptSanitizer(LZString.decompressFromBase64(fromBin(textBin)))
				}else{
					msgElement.innerHTML = decryptSanitizer(b64DecodeUnicode(fromBin(textBin)))    //binary output turned to base64 first, then into UTF8 text
				}
				},
				iter2);
		},10);
	});
}

// Check for file tail steganography
function checkFileTailStego(imageElement, password, compressed, callback){
	// Fetch the image as blob
	fetch(imageElement.src)
		.then(response => response.blob())
		.then(blob => blob.arrayBuffer())
		.then(arrayBuffer => {
			// Convert to string to search for our marker
			var decoder = new TextDecoder();
			var imageData = decoder.decode(arrayBuffer);
			
			// Look for our marker
			var marker = "PASSLOK_STEGO_TAIL";
			var startIndex = imageData.indexOf(marker);
			
			if(startIndex !== -1){
				// Found the marker, extract the data
				var endIndex = imageData.indexOf(marker, startIndex + marker.length);
				if(endIndex !== -1){
					var encodedData = imageData.substring(startIndex + marker.length, endIndex);
					
					// Check if password is required
					var passwordIndex = encodedData.indexOf('|');
					if(passwordIndex !== -1){
						var storedPassword = encodedData.substring(0, passwordIndex);
						var actualData = encodedData.substring(passwordIndex + 1);
						
						// Verify password
						if(storedPassword === password){
							// Decode the data
							var decodedData;
							try{
								if(compressed){
									decodedData = LZString.decompressFromBase64(actualData);
								}else{
									decodedData = b64DecodeUnicode(actualData);
								}
								if(decodedData){
									callback(decodedData, 'Reveal successful');
									return;
								}
							}catch(e){
								console.error('Error decoding file tail data:', e);
							}
						}else{
							// Wrong password
							callback('', '密码错误');
							return;
						}
					}else{
						// No password, directly decode
						var decodedData;
						try{
							if(compressed){
								decodedData = LZString.decompressFromBase64(encodedData);
							}else{
								decodedData = b64DecodeUnicode(encodedData);
							}
							if(decodedData){
								callback(decodedData, 'Reveal successful');
								return;
							}
						}catch(e){
							console.error('Error decoding file tail data:', e);
						}
					}
				}
			}
			
			// No file tail data found
			callback('', '没有找到文件尾隐写数据');
		})
		.catch(error => {
			console.error('Error checking file tail steganography:', error);
			callback('', '检查文件尾隐写时出错');
		});
}

//gets the histogram of an array, in this format: 0, 1, -1, 2, -2, ..., n, -n. Inputs are the array and n, output is the histogram. For testing purposes.
function getHistogram(array, n){
	var output = new Array(2*n + 2),
		length = array.length,
		counter1 = 0,
		counter2 = 0;
	
	for(var i = 0; i <= n; i++){
		counter1 = counter2 = 0;
		for(var j = 0; j < length; j++){
			if(array[j] == i) counter1++;
			if(array[j] == -i) counter2++
		}
		output[2*i] = counter1;
		output[2*i+1] = counter2
	}
	return output.slice(1)
}

//this is for showing and hiding text in the Password box
function showPwd(){
	if(showPwdMode.checked){
		imagePwd.type = "text"
	}else{
		imagePwd.type = "password"
	}
}



//for rich text editing
function formatDoc(sCmd, sValue){
	  document.execCommand(sCmd, false, sValue); mainBox.focus()
}

//this one escapes dangerous characters, preserving non-breaking spaces
function escapeHTML(str){
	escapeHTML.replacements = { "&": "&amp;", '"': "&quot;", "'": "&#039;", "<": "&lt;", ">": "&gt;" };
	str = str.replace(/&nbsp;/gi,'non-breaking-space')
	str = str.replace(/[&"'<>]/g, function (m){
		return escapeHTML.replacements[m];
	});
	return str.replace(/non-breaking-space/g,'&nbsp;')
}

//remove XSS vectors using DOMPurify
function decryptSanitizer(string){
	return DOMPurify.sanitize(string, {ADD_DATA_URI_TAGS: ['a']})
}

//The rest is modified from WiseHash. https://github.com/fruiz500/whisehash
//function to test key strength and come up with appropriate key stretching. Based on WiseHash
function keyStrength(pwd,display) {
	var entropy = entropycalc(pwd);
	
  if(display){
	if(entropy == 0){
		var msg = '这是一个已知的坏密钥!';
		var colorName = 'magenta'
	}else if(entropy < 20){
		var msg = '非常差!';
		var colorName = 'magenta'
	}else if(entropy < 40){
		var msg = '弱!';
		var colorName = 'red'
	}else if(entropy < 60){
		var msg = '中等';
		var colorName = 'orange'
	}else if(entropy < 90){
		var msg = '良好!';
		var colorName = 'green'
	}else if(entropy < 120){
		var msg = '优秀!';
		var colorName = 'blue'
	}else{
		var msg = '过度安全!';
		var colorName = 'cyan'
	}
  }

	var iter = Math.max(1,Math.min(20,Math.ceil(24 - entropy/5)));			//set the scrypt iteration exponent based on entropy: 1 for entropy >= 120, 20(max) for entropy <= 20
		
	msg = 'Password entropy: ' + Math.round(entropy*100)/100 + ' bits. ' + msg;
	
	if(display){
		document.getElementById('imageMsg').innerHTML = "<span id='pwdMsg'>" + msg + "</span>";
		document.getElementById('pwdMsg').style.color = colorName;
	}
	return iter
};

//takes a string and calculates its entropy in bits, taking into account the kinds of characters used and parts that may be in the general wordlist (reduced credit) or the blacklist (no credit)
function entropycalc(pwd){

//find the raw Keyspace
	var numberRegex = new RegExp("^(?=.*[0-9]).*$", "g");
	var smallRegex = new RegExp("^(?=.*[a-z]).*$", "g");
	var capRegex = new RegExp("^(?=.*[A-Z]).*$", "g");
	var base64Regex = new RegExp("^(?=.*[/+]).*$", "g");
	var otherRegex = new RegExp("^(?=.*[^a-zA-Z0-9/+]).*$", "g");

	pwd = pwd.replace(/\s/g,'');										//no credit for spaces

	var Ncount = 0;
	if(numberRegex.test(pwd)){
		Ncount = Ncount + 10;
	}
	if(smallRegex.test(pwd)){
		Ncount = Ncount + 26;
	}
	if(capRegex.test(pwd)){
		Ncount = Ncount + 26;
	}
	if(base64Regex.test(pwd)){
		Ncount = Ncount + 2;
	}
	if(otherRegex.test(pwd)){
		Ncount = Ncount + 31;											//assume only printable characters
	}

//start by finding words that might be on the blacklist (no credit)
	var pwd = reduceVariants(pwd);
	var wordsFound = pwd.match(blackListExp);							//array containing words found on the blacklist
	if(wordsFound){
		for(var i = 0; i < wordsFound.length;i++){
			pwd = pwd.replace(wordsFound[i],'');						//remove them from the string
		}
	}

//now look for regular words on the wordlist
	wordsFound = pwd.match(wordListExp);									//array containing words found on the regular wordlist
	if(wordsFound){
		wordsFound = wordsFound.filter(function(elem, pos, self) {return self.indexOf(elem) == pos;});	//remove duplicates from the list
		var foundLength = wordsFound.length;							//to give credit for words found we need to count how many
		for(var i = 0; i < wordsFound.length;i++){
			pwd = pwd.replace(new RegExp(wordsFound[i], "g"),'');									//remove all instances
		}
	}else{
		var foundLength = 0;
	}

	pwd = pwd.replace(/(.+?)\1+/g,'$1');								//no credit for repeated consecutive character groups

	if(pwd != ''){
		return (pwd.length*Math.log(Ncount) + foundLength*Math.log(wordLength + blackLength))/Math.LN2
	}else{
		return (foundLength*Math.log(wordLength + blackLength))/Math.LN2
	}
}

//take into account common substitutions, ignore spaces and case
function reduceVariants(string){
	return string.toLowerCase().replace(/[óòöôõo]/g,'0').replace(/[!íìïîi]/g,'1').replace(/[z]/g,'2').replace(/[éèëêe]/g,'3').replace(/[@áàäâãa]/g,'4').replace(/[$s]/g,'5').replace(/[t]/g,'7').replace(/[b]/g,'8').replace(/[g]/g,'9').replace(/[úùüû]/g,'u');
}

//this is for showing and hiding text in password input box
function showPwd(){
	if(imagePwd.type == "password"){
		imagePwd.type = "text";
		showKey.src = hideImg	
	}else{
		imagePwd.type = "password";
		showKey.src = eyeImg
	}
	keyStrength(imagePwd.value.trim(),true)
}

//for showing/hiding password fields
const eyeImg = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAMAAADXqc3KAAAASFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACrhKybAAAAF3RSTlMA5Qyz9kEFh3rd1sjDoGsfHRKwQIp+Qzv02bEAAACJSURBVCjPvVBJEoQgDMwCAfeFmfH/P51KkFKL0qN9SXdDVngRy8joHPK4XGyJbtvhohz+3G0ndHPxp0b1mojSqqyZsk+tqphFVN6S8cH+g3wQgwCrGtT3VjhB0BB26QGgN0aAGhDIZP/wUHLrUrk5g4RT83rcbxn3WJA90Y/zgs8nqY94d/b38AeFUhCT+3yIqgAAAABJRU5ErkJggg==",
	hideImg = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAMAAADXqc3KAAAAb1BMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABt6r1GAAAAJHRSTlMAFNTiDPTNBvnaulFBAe/osrGBZCXSwIdnLhzIqKd7XFRLSjAYduwyAAAAuklEQVQoz62QRxbDIAwFhWkhwb07PeH+Z4wQPMjCS89KegP6AjiWSbF9oVzBQNyNlKZZ/s+wwpvLyXlkp7P5umiIcYDIwB0ZLWzrTb3GSQYbMsjDl3wj0fj6TDmpK7F60nnLeDCW2h6rgioBVZgmwlwUJoo6bkC7KRQ9iQ/MzuWtXyjKKcTpmVc8mht4Nu5NV+Y/UAKItaY7byHsOeSkp48uQSahO+kiISfD+ha/nbcLwxwFuzB1hUP5AR4JF1hy2DV7AAAAAElFTkSuQmCC";
