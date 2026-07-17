import React, { useState } from 'react';
import { useAppContext } from '../store/AppContext';
import { Upload, Download, Eye, File, Folder } from 'lucide-react';

export const CasesVault = () => {
  const { state, addDocument } = useAppContext();
  const [isDragging, setIsDragging] = useState(false);
  
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };
  
  const handleDragLeave = () => {
    setIsDragging(false);
  };
  
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      
      // Simulate file upload
      addDocument({
        caseId: state.cases[0]?.id || 'general',
        name: file.name,
        type: file.type || 'application/octet-stream',
        url: '#',
        uploadedBy: state.currentUser.id
      });
      
      alert(`File "${file.name}" uploaded successfully to the secure vault.`);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold mb-1">My Cases & Document Vault</h1>
        <p className="text-slate-500">Manage your active legal matters and securely share files</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Active Cases */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Folder className="text-slate-400" /> Matter Directory
          </h2>
          {state.cases.map(c => (
            <div key={c.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:border-emerald-300 transition-colors cursor-pointer">
              <h3 className="font-bold text-lg mb-1 text-slate-800">{c.title}</h3>
              <p className="text-sm text-slate-500 mb-3">{c.description}</p>
              
              <div className="flex justify-between items-center">
                <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                  c.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                  c.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' :
                  'bg-amber-100 text-amber-700'
                }`}>
                  {c.status}
                </span>
                <span className="text-xs text-slate-400">Created {new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Document Vault */}
        <div className="lg:col-span-2 flex flex-col">
          <h2 className="text-xl font-bold mb-4">Secure Document Vault</h2>
          
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
            <div className="p-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-semibold text-slate-700">Shared Files</h3>
            </div>
            
            <div className="p-2 flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-slate-400 text-sm border-b border-slate-100">
                    <th className="font-medium p-2">File Name</th>
                    <th className="font-medium p-2">Type</th>
                    <th className="font-medium p-2">Date Added</th>
                    <th className="font-medium p-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {state.documents.map(doc => (
                    <tr key={doc.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors group">
                      <td className="py-1.5 px-2 font-medium text-slate-700 flex items-center gap-3">
                        <File size={16} className="text-slate-400" /> {doc.name}
                      </td>
                      <td className="py-1.5 px-2 text-slate-500 text-sm">{doc.type.split('/')[1]?.toUpperCase() || 'FILE'}</td>
                      <td className="py-1.5 px-2 text-slate-500 text-sm">
                        {doc.createdAt ? new Date(doc.createdAt).toLocaleString(undefined, {
                          month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
                        }) : 'Just now'}
                      </td>
                      <td className="py-1.5 px-2 text-right space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="text-slate-500 hover:text-emerald-600 p-1 bg-white rounded shadow-sm border border-slate-200">
                          <Eye size={16} />
                        </button>
                        <button className="text-slate-500 hover:text-emerald-600 p-1 bg-white rounded shadow-sm border border-slate-200">
                          <Download size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {state.documents.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-slate-500">No documents found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            
            <div 
              className={`mt-auto m-4 p-8 border-2 border-dashed rounded-xl text-center transition-colors ${
                isDragging ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-slate-50'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center mx-auto mb-3 text-slate-400">
                <Upload size={24} />
              </div>
              <h4 className="font-semibold text-slate-700 mb-1">Drag and drop files to upload</h4>
              <p className="text-sm text-slate-500">Or click to browse from your computer (Mock Simulation)</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
