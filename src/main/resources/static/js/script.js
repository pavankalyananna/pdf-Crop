// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
    initializeDocumentTypes();
});

// DOM Elements
const elements = {
    pdfFile: document.getElementById('pdfFile'),
    uploadBox: document.getElementById('uploadBox'),
    uploadBtn: document.getElementById('uploadBtn'),
    fileInfo: document.getElementById('fileInfo'),
    documentType: document.getElementById('documentType'),
    frontFileName: document.getElementById('frontFileName'),
    backFileName: document.getElementById('backFileName'),
    filenameSection: document.getElementById('filenameSection'),
    generateBtn: document.getElementById('generateBtn'),
    status: document.getElementById('status'),
    resultsGrid: document.getElementById('resultsGrid'),
    emptyResults: document.getElementById('emptyResults'),
    downloadSection: document.getElementById('downloadSection'),
    downloadAllBtn: document.getElementById('downloadAllBtn'),
    previewSection: document.getElementById('previewSection'),
    previewImage: document.getElementById('previewImage'),
    previewPlaceholder: document.getElementById('previewPlaceholder'),
    prevPage: document.getElementById('prevPage'),
    nextPage: document.getElementById('nextPage'),
    pageInfo: document.getElementById('pageInfo')
};

let currentFile = null;
let currentPage = 0;
let totalPages = 0;
let currentDocumentType = null;
let croppedImages = [];

function setupEventListeners() {
    // File upload button click
    if (elements.uploadBtn) {
        elements.uploadBtn.addEventListener('click', function() {
            elements.pdfFile.click();
        });
    }
    
    // File input change event
    if (elements.pdfFile) {
        elements.pdfFile.addEventListener('change', handleFileSelect);
    }
    
    // Drag and drop events
    if (elements.uploadBox) {
        elements.uploadBox.addEventListener('dragover', handleDragOver);
        elements.uploadBox.addEventListener('drop', handleDrop);
        elements.uploadBox.addEventListener('dragleave', handleDragLeave);
    }
    
    // Document type change
    if (elements.documentType) {
        elements.documentType.addEventListener('change', handleDocumentTypeChange);
    }
    
    // Generate button click
    if (elements.generateBtn) {
        elements.generateBtn.addEventListener('click', generateCroppedImages);
    }
    
    // Download all button
    if (elements.downloadAllBtn) {
        elements.downloadAllBtn.addEventListener('click', downloadAllImages);
    }
    
    // Page navigation
    if (elements.prevPage) {
        elements.prevPage.addEventListener('click', () => changePage(-1));
    }
    
    if (elements.nextPage) {
        elements.nextPage.addEventListener('click', () => changePage(1));
    }
    
    // Filename inputs change
    if (elements.frontFileName) {
        elements.frontFileName.addEventListener('input', updateGenerateButton);
    }
    
    if (elements.backFileName) {
        elements.backFileName.addEventListener('input', updateGenerateButton);
    }
}

function initializeDocumentTypes() {
    // Load document types from backend
    fetch('/document-types')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                populateDocumentTypes(data.documentTypes);
            }
        })
        .catch(error => {
            console.error('Error loading document types:', error);
        });
}

function populateDocumentTypes(documentTypes) {
    const select = elements.documentType;
    select.innerHTML = '<option value="">-- Select Document Type --</option>';
    
    documentTypes.forEach(type => {
        const option = document.createElement('option');
        option.value = type.value;
        option.textContent = type.displayName;
        select.appendChild(option);
    });
}

function handleDocumentTypeChange() {
    const selectedValue = elements.documentType.value;
    
    if (selectedValue) {
        currentDocumentType = selectedValue;
        
        // Show document info
        document.querySelectorAll('.info-card').forEach(card => {
            card.style.display = card.dataset.type === selectedValue ? 'block' : 'none';
        });
        
        // Enable upload button
        elements.uploadBtn.disabled = false;
        elements.uploadBtn.innerHTML = '<i class="fas fa-folder-open"></i> Browse PDF File';
        
        // Show filename section
        elements.filenameSection.style.display = 'block';
        
        // Update default file names if file is already selected
        if (currentFile) {
            updateDefaultFileNames();
        }
        
        updateGenerateButton();
        showStatus(`Selected: ${elements.documentType.options[elements.documentType.selectedIndex].text}`, 'info');
    } else {
        currentDocumentType = null;
        elements.uploadBtn.disabled = true;
        elements.filenameSection.style.display = 'none';
        elements.generateBtn.disabled = true;
        showStatus('Please select a document type', 'warning');
    }
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        loadFile(file);
    }
}

function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    elements.uploadBox.style.borderColor = '#667eea';
    elements.uploadBox.style.background = '#f0f4ff';
}

function handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    elements.uploadBox.style.borderColor = '#6c757d';
    elements.uploadBox.style.background = '#f8f9fa';
}

function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    
    elements.uploadBox.style.borderColor = '#6c757d';
    elements.uploadBox.style.background = '#f8f9fa';
    
    const file = event.dataTransfer.files[0];
    if (file) {
        loadFile(file);
    }
}

function loadFile(file) {
    if (!currentDocumentType) {
        showStatus('Please select document type first', 'error');
        return;
    }
    
    if (!file.name.toLowerCase().endsWith('.pdf')) {
        showStatus('Only PDF files are allowed', 'error');
        return;
    }
    
    currentFile = file;
    elements.fileInfo.textContent = `📄 ${file.name} (${formatFileSize(file.size)})`;
    showStatus('Uploading PDF...', 'loading');
    
    // Create FormData
    const formData = new FormData();
    formData.append('file', file);
    
    // Upload file
    fetch('/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            totalPages = data.pageInfo.totalPages;
            currentPage = 0;
            
            // Update default file names
            updateDefaultFileNames();
            
            // Load preview
            loadPreview();
            
            showStatus('PDF uploaded successfully!', 'success');
            updateGenerateButton();
        } else {
            showStatus(data.error || 'Failed to upload PDF', 'error');
            currentFile = null;
        }
    })
    .catch(error => {
        showStatus('Error uploading file: ' + error.message, 'error');
        currentFile = null;
    });
}

function updateDefaultFileNames() {
    if (!currentFile || !currentDocumentType) return;
    
    fetch(`/get-default-filenames?documentType=${currentDocumentType}&originalFilename=${encodeURIComponent(currentFile.name)}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                if (elements.frontFileName && !elements.frontFileName.value) {
                    elements.frontFileName.value = data.frontFileName;
                }
                if (elements.backFileName && !elements.backFileName.value) {
                    elements.backFileName.value = data.backFileName;
                }
            }
        })
        .catch(error => {
            console.error('Error getting default file names:', error);
        });
}

function loadPreview() {
    if (!currentFile) return;
    
    showStatus('Loading preview...', 'loading');
    
    const formData = new FormData();
    formData.append('file', currentFile);
    formData.append('page', currentPage);
    formData.append('dpi', 150);
    
    fetch('/preview', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Show preview section
            elements.previewSection.style.display = 'block';
            elements.previewPlaceholder.style.display = 'none';
            elements.previewImage.style.display = 'block';
            
            // Set preview image with cache busting
            elements.previewImage.src = data.previewUrl + '?t=' + new Date().getTime();
            
            // Update page info
            updatePageInfo(data.pageInfo);
            
            showStatus('Preview loaded', 'success');
        } else {
            showStatus(data.error || 'Failed to load preview', 'error');
        }
    })
    .catch(error => {
        showStatus('Error loading preview: ' + error.message, 'error');
    });
}

function updatePageInfo(pageInfo) {
    if (elements.pageInfo) {
        elements.pageInfo.textContent = `Page ${currentPage + 1} of ${totalPages}`;
    }
    
    // Enable/disable page navigation
    if (elements.prevPage) {
        elements.prevPage.disabled = currentPage <= 0;
    }
    if (elements.nextPage) {
        elements.nextPage.disabled = currentPage >= totalPages - 1;
    }
}

function changePage(delta) {
    const newPage = currentPage + delta;
    if (newPage >= 0 && newPage < totalPages) {
        currentPage = newPage;
        loadPreview();
    }
}

function updateGenerateButton() {
    if (elements.generateBtn) {
        const isEnabled = currentDocumentType && currentFile;
        elements.generateBtn.disabled = !isEnabled;
        elements.generateBtn.innerHTML = isEnabled 
            ? '<i class="fas fa-crop"></i> Generate Cropped Images'
            : '<i class="fas fa-ban"></i> Select Document Type & Upload PDF First';
    }
}

function generateCroppedImages() {
    if (!currentDocumentType || !currentFile) {
        showStatus('Please select document type and upload PDF first', 'error');
        return;
    }
    
    showStatus('Generating cropped images...', 'loading');
    
    const formData = new FormData();
    formData.append('file', currentFile);
    formData.append('documentType', currentDocumentType);
    
    // Add custom file names if provided
    if (elements.frontFileName && elements.frontFileName.value) {
        formData.append('frontFileName', elements.frontFileName.value);
    }
    if (elements.backFileName && elements.backFileName.value) {
        formData.append('backFileName', elements.backFileName.value);
    }
    
    fetch('/crop-document', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            croppedImages = data.images || [];
            displayResults(data);
            showStatus(data.message, 'success');
        } else {
            showStatus(data.message || 'Failed to generate images', 'error');
            clearResults();
        }
    })
    .catch(error => {
        showStatus('Error: ' + error.message, 'error');
        clearResults();
    });
}

function displayResults(response) {
    if (!response.images || response.images.length === 0) {
        clearResults();
        return;
    }
    
    // Hide empty results message
    if (elements.emptyResults) {
        elements.emptyResults.style.display = 'none';
    }
    
    // Clear existing results
    if (elements.resultsGrid) {
        elements.resultsGrid.innerHTML = '';
        elements.resultsGrid.style.display = 'grid';
    }
    
    // Add each cropped image to results grid
    response.images.forEach((image, index) => {
        const resultCard = createResultCard(image, index);
        if (elements.resultsGrid) {
            elements.resultsGrid.appendChild(resultCard);
        }
    });
    
    // Show download section
    if (elements.downloadSection) {
        elements.downloadSection.style.display = 'block';
    }
    
    // Update results count
    const countElement = document.getElementById('resultsCount');
    if (countElement) {
        countElement.textContent = `${response.images.length} image(s) generated`;
    }
}

function createResultCard(image, index) {
    const card = document.createElement('div');
    card.className = 'result-card';
    
    card.innerHTML = `
        <img src="${image.imageUrl}?t=${new Date().getTime()}" 
             alt="${image.displayName}" 
             class="result-image"
             onclick="previewImage('${image.imageUrl}', '${image.displayName}')">
        <div class="result-info">
            <div class="result-name">${image.displayName}</div>
            <div class="result-dimensions">${image.width} × ${image.height} px</div>
            <div class="filename-preview">${image.fileName}</div>
            <div class="result-actions">
                <button class="btn-small btn-primary" onclick="downloadSingleImage('${image.downloadUrl}')">
                    <i class="fas fa-download"></i> Download
                </button>
                <button class="btn-small btn-secondary" onclick="editFileName(${index})">
                    <i class="fas fa-edit"></i> Rename
                </button>
            </div>
        </div>
    `;
    
    return card;
}

function previewImage(imageUrl, title) {
    const modal = document.getElementById('imageModal');
    const modalImage = document.getElementById('modalImage');
    const modalTitle = document.getElementById('modalTitle');
    const downloadBtn = document.getElementById('downloadFromModal');
    
    if (modal && modalImage && modalTitle && downloadBtn) {
        modalImage.src = imageUrl + '?t=' + new Date().getTime();
        modalTitle.textContent = title;
        
        // Set download button action
        downloadBtn.onclick = function() {
            downloadSingleImage(imageUrl.replace('/temp/', '/download?filename='));
        };
        
        modal.style.display = 'flex';
        
        // Close modal when clicking X
        const closeBtn = document.querySelector('.close-modal');
        if (closeBtn) {
            closeBtn.onclick = function() {
                modal.style.display = 'none';
            };
        }
        
        // Close modal when clicking outside
        modal.onclick = function(event) {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        };
    }
}

function downloadSingleImage(downloadUrl) {
    window.open(downloadUrl, '_blank');
}

function editFileName(index) {
    if (index >= 0 && index < croppedImages.length) {
        const image = croppedImages[index];
        const newName = prompt('Enter new file name:', image.fileName);
        
        if (newName && newName.trim() !== '') {
            let fileName = newName.trim();
            if (!fileName.toLowerCase().endsWith('.png')) {
                fileName += '.png';
            }
            
            // Update in the array
            croppedImages[index].fileName = fileName;
            croppedImages[index].downloadUrl = croppedImages[index].downloadUrl.replace(
                /originalName=[^&]*/,
                'originalName=' + encodeURIComponent(fileName)
            );
            
            // Update in the UI
            const cards = document.querySelectorAll('.result-card');
            if (cards[index]) {
                const filenamePreview = cards[index].querySelector('.filename-preview');
                if (filenamePreview) {
                    filenamePreview.textContent = fileName;
                }
            }
            
            showStatus('File name updated', 'success');
        }
    }
}

function downloadAllImages() {
    if (croppedImages.length === 0) {
        showStatus('No images to download', 'error');
        return;
    }
    
    showStatus('Preparing download...', 'loading');
    
    // Prepare download requests
    const downloadRequests = croppedImages.map(image => ({
        filename: image.imageUrl.replace('/temp/', ''),
        originalName: image.fileName
    }));
    
    // Send batch download request
    fetch('/download-batch', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(downloadRequests)
    })
    .then(response => {
        if (response.ok) {
            return response.blob();
        }
        throw new Error('Failed to download');
    })
    .then(blob => {
        // Create download link
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cropped_documents_${Date.now()}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showStatus('Download started!', 'success');
    })
    .catch(error => {
        showStatus('Error downloading: ' + error.message, 'error');
    });
}

function clearResults() {
    if (elements.resultsGrid) {
        elements.resultsGrid.innerHTML = '';
        elements.resultsGrid.style.display = 'none';
    }
    
    if (elements.emptyResults) {
        elements.emptyResults.style.display = 'block';
    }
    
    if (elements.downloadSection) {
        elements.downloadSection.style.display = 'none';
    }
    
    croppedImages = [];
}

function resetAll() {
    // Reset file input
    if (elements.pdfFile) {
        elements.pdfFile.value = '';
    }
    
    // Reset UI
    currentFile = null;
    currentDocumentType = null;
    croppedImages = [];
    
    if (elements.fileInfo) {
        elements.fileInfo.textContent = 'No file selected';
    }
    
    if (elements.documentType) {
        elements.documentType.value = '';
    }
    
    if (elements.frontFileName) {
        elements.frontFileName.value = '';
    }
    
    if (elements.backFileName) {
        elements.backFileName.value = '';
    }
    
    if (elements.filenameSection) {
        elements.filenameSection.style.display = 'none';
    }
    
    if (elements.uploadBtn) {
        elements.uploadBtn.disabled = true;
    }
    
    if (elements.generateBtn) {
        elements.generateBtn.disabled = true;
    }
    
    if (elements.previewSection) {
        elements.previewSection.style.display = 'none';
    }
    
    clearResults();
    showStatus('Reset completed. Select document type to begin.', 'info');
}

function showStatus(message, type = 'info') {
    if (!elements.status) return;
    
    // Clear previous classes
    elements.status.className = 'status';
    
    let icon = 'fas fa-info-circle';
    let color = '#2196F3';
    
    switch(type) {
        case 'success':
            icon = 'fas fa-check-circle';
            color = '#4CAF50';
            break;
        case 'error':
            icon = 'fas fa-exclamation-circle';
            color = '#f44336';
            break;
        case 'loading':
            icon = 'fas fa-spinner fa-spin';
            color = '#FF9800';
            break;
        case 'warning':
            icon = 'fas fa-exclamation-triangle';
            color = '#FF9800';
            break;
    }
    
    elements.status.innerHTML = `<i class="${icon}"></i> ${message}`;
    elements.status.style.borderLeftColor = color;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Make functions globally available
window.previewImage = previewImage;
window.downloadSingleImage = downloadSingleImage;
window.editFileName = editFileName;
window.changePage = changePage;
window.resetAll = resetAll;