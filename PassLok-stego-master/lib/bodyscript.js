//stuff that loads after the DOM
window.onload = function() {

//resizes main box so it fits within the window
	function textHeight(){
		var	fullHeight = document.documentElement.clientHeight,
			offsetHeight = 320;
		
		// Adjust offset for mobile devices
		if (window.innerWidth <= 768) {
			offsetHeight = 380; // More space for mobile layout
		}
		
		mainBox.style.height = Math.max(300, fullHeight - offsetHeight) + 'px';
		if (mainBoxDecode) {
			mainBoxDecode.style.height = Math.max(300, fullHeight - offsetHeight) + 'px';
		}
	}

	textHeight();

//fixes after inline styles were moved to css file
	showKey.src = eyeImg;
	if (showKeyDecode) {
		showKeyDecode.src = eyeImg;
	}

//event listeners for buttons etc.
	window.addEventListener('resize',function(){
		textHeight();
		// Force reflow for responsive layout
		setTimeout(function(){
			textHeight();
		}, 100);
	});
	
	// Handle orientation change for mobile devices
	window.addEventListener('orientationchange', function(){
		setTimeout(function(){
			textHeight();
		}, 100);
	});

	mainFile.addEventListener('change', loadFileAsURL);
	mainFile.addEventListener('click', function(){this.value = '';});

	imgFile.addEventListener('change', loadImage);
	imgFile.addEventListener('click', function(){this.value = '';});

	imageFile.addEventListener('change', importImage);
	imageFile.addEventListener('click', function(){this.value = '';});

	// Decode screen elements
	if (imageFileDecode) {
		imageFileDecode.addEventListener('change', importImageDecode);
		imageFileDecode.addEventListener('click', function(){this.value = '';});
	}

	encodePNGBtn.addEventListener('click', encode);

	encodeJPGBtn.addEventListener('click', encode);

	appendBtn.addEventListener('click', appendToFileTail);

    decodeBtn.addEventListener('click', decode);

	clearBtn.addEventListener('click', function(){mainBox.innerHTML = ''; imageListBox.innerHTML = ''; disableDownload();});
	
	downloadBtn.addEventListener('click', downloadProcessedImage);

	if (clearBtnDecode) {
		clearBtnDecode.addEventListener('click', function(){mainBoxDecode.innerHTML = '';});
	}

	imagePwd.addEventListener('keyup', function(){if(smartPwdMode.checked) keyStrength(imagePwd.value,true)});

	if (imagePwdDecode) {
		imagePwdDecode.addEventListener('keyup', function(){if(smartPwdModeDecode.checked) keyStrength(imagePwdDecode.value,true)});
	}

//	showPwdMode.addEventListener('click', showPwd);
	showKey.addEventListener('click', showPwd);

	if (showKeyDecode) {
		showKeyDecode.addEventListener('click', showPwdDecode);
	}

	smartPwdMode.addEventListener('click', function(){imageMsg.textContent = ''});

	if (smartPwdModeDecode) {
		smartPwdModeDecode.addEventListener('click', function(){imageMsgDecode.textContent = ''});
	}


	
	mainBox.addEventListener('paste', function(){if(preview.src.slice(0,4) == 'data') setTimeout(updateCapacity,0)});
	imageListBox.addEventListener('DOMSubtreeModified', function(){if(preview.src.slice(0,4) == 'data') setTimeout(updateCapacity,0)});

	// 富文本编辑功能已移除，仅保留图片和文件导入
	

	
	// Navigation bar events
	navEncode.addEventListener('click', function() {
		navEncode.classList.add('active');
		navDecode.classList.remove('active');
		encodeScr.style.display = 'block';
		decodeScr.style.display = 'none';
	});
	
	navDecode.addEventListener('click', function() {
		navDecode.classList.add('active');
		navEncode.classList.remove('active');
		decodeScr.style.display = 'block';
		encodeScr.style.display = 'none';
	});
}

// Additional functions for decode screen
function importImageDecode() {
	var file = imageFileDecode.files[0];
	if (!file) return;
	var reader = new FileReader();
	reader.onload = function(e) {
		document.getElementById('previewContainerDecode').style.display = 'block';
		previewDecode.src = e.target.result;
		document.getElementById('previewFilenameDecode').textContent = file.name;
		imageMsgDecode.textContent = '';
	};
	reader.readAsDataURL(file);
}

function showPwdDecode() {
	if (imagePwdDecode.type === 'password') {
		imagePwdDecode.type = 'text';
		showKeyDecode.src = eyeImg.replace('eye', 'eye-off');
	} else {
		imagePwdDecode.type = 'password';
		showKeyDecode.src = eyeImg;
	}
}