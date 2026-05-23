"use client";

import React, { useState, useMemo } from "react";
import { TcgCard, CollectionState } from "@/types/tcg";
import { X, Plus, Save, Trash2, Edit2, AlertCircle } from "lucide-react";

type PocketDeckBuilderProps = {
  collection: CollectionState;
  cards: TcgCard[];
  onSaveDecks: (decks: CollectionState["decks"]) => void;
  onClose: () => void;
};

export default function PocketDeckBuilder({ collection, cards, onSaveDecks, onClose }: PocketDeckBuilderProps) {
  const [view, setView] = useState<"list" | "edit">("list");
  const [editingDeck, setEditingDeck] = useState<{ id: string; name: string; cardIds: string[]; energyTypes: string[] } | null>(null);

  const ENERGY_TYPES = ["Grass", "Fire", "Water", "Lightning", "Psychic", "Fighting", "Darkness", "Metal"];

  // Maps for fast lookup
  const cardsById = useMemo(() => {
    const map = new Map<string, TcgCard>();
    cards.forEach(c => map.set(c.id, c));
    return map;
  }, [cards]);

  // Available owned cards (filter out cards the user doesn't own)
  const ownedCards = useMemo(() => {
    return cards.filter(c => (collection.collectedCards[c.id] || 0) > 0);
  }, [cards, collection.collectedCards]);

  const handleCreateNew = () => {
    setEditingDeck({
      id: `deck-${Date.now()}`,
      name: `New Deck ${collection.decks.length + 1}`,
      cardIds: [],
      energyTypes: []
    });
    setView("edit");
  };

  const handleEdit = (deck: CollectionState["decks"][0]) => {
    setEditingDeck({ ...deck, cardIds: [...deck.cardIds], energyTypes: [...(deck.energyTypes || [])] });
    setView("edit");
  };

  const handleDelete = (id: string) => {
    if (confirm("Delete this deck?")) {
      onSaveDecks(collection.decks.filter(d => d.id !== id));
    }
  };

  const handleAddCard = (card: TcgCard) => {
    if (!editingDeck) return;
    if (editingDeck.cardIds.length >= 20) {
      alert("Deck is full! Maximum 20 cards.");
      return;
    }

    const ownedCount = collection.collectedCards[card.id] || 0;
    const inDeckCountId = editingDeck.cardIds.filter(id => id === card.id).length;
    
    // Pocket rule: Max 2 of same name
    const inDeckCountName = editingDeck.cardIds
      .map(id => cardsById.get(id))
      .filter(c => c && c.name === card.name).length;

    if (inDeckCountId >= ownedCount) {
      alert("You don't own any more copies of this specific card.");
      return;
    }

    if (inDeckCountName >= 2 && !card.types?.includes("Energy")) {
      alert("You can only have up to 2 cards with the same name in a deck.");
      return;
    }
    
    // Auto-suggest energy type when adding a pokemon
    const newEnergyTypes = [...editingDeck.energyTypes];
    if (card.types && card.types.length > 0 && editingDeck.energyTypes.length < 3) {
      const type = card.types[0];
      if (ENERGY_TYPES.includes(type) && !newEnergyTypes.includes(type)) {
        newEnergyTypes.push(type);
      }
    }

    setEditingDeck({
      ...editingDeck,
      cardIds: [...editingDeck.cardIds, card.id],
      energyTypes: newEnergyTypes
    });
  };

  const handleRemoveCard = (index: number) => {
    if (!editingDeck) return;
    const newIds = [...editingDeck.cardIds];
    newIds.splice(index, 1);
    setEditingDeck({
      ...editingDeck,
      cardIds: newIds
    });
  };

  const handleSaveDeck = () => {
    if (!editingDeck) return;
    if (editingDeck.cardIds.length !== 20) {
      alert(`A deck must contain exactly 20 cards! Currently: ${editingDeck.cardIds.length}`);
      return;
    }
    if (editingDeck.energyTypes.length === 0) {
      alert(`You must select at least 1 Energy Type for your Energy Zone!`);
      return;
    }

    const newDecks = [...collection.decks];
    const existingIndex = newDecks.findIndex(d => d.id === editingDeck.id);
    if (existingIndex >= 0) {
      newDecks[existingIndex] = editingDeck;
    } else {
      newDecks.push(editingDeck);
    }
    
    onSaveDecks(newDecks);
    setView("list");
    setEditingDeck(null);
  };

  if (view === "list") {
    return (
      <div className="flex flex-col h-full bg-[#f4f7f9] p-4 font-sans select-none overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">Your Decks</h2>
            <p className="text-xs text-slate-500 font-bold">Build a 20-card deck to battle</p>
          </div>
          <button onClick={onClose} className="p-2 bg-white rounded-full text-slate-400 hover:text-rose-500 shadow-sm border border-slate-200">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <button 
            onClick={handleCreateNew}
            className="flex items-center justify-center gap-2 p-4 bg-white border-2 border-dashed border-sky-300 rounded-2xl text-sky-500 font-bold hover:bg-sky-50 hover:border-sky-400 transition-colors shadow-sm h-24"
          >
            <Plus size={24} /> Create New Deck
          </button>

          {collection.decks.map(deck => (
            <div key={deck.id} className="flex justify-between items-center p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
              <div>
                <h3 className="font-bold text-slate-800">{deck.name}</h3>
                <span className={`text-xs font-mono font-bold ${deck.cardIds.length === 20 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {deck.cardIds.length}/20 Cards
                </span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleEdit(deck)} className="p-2 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200">
                  <Edit2 size={18} />
                </button>
                <button onClick={() => handleDelete(deck.id)} className="p-2 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-100">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-800 p-2 font-sans select-none text-white">
      {/* Editor Header */}
      <div className="flex justify-between items-center p-2 mb-2 bg-slate-900/50 rounded-xl border border-white/10">
        <div className="flex flex-col">
          <input 
            type="text" 
            value={editingDeck?.name || ""}
            onChange={(e) => setEditingDeck(prev => prev ? { ...prev, name: e.target.value } : null)}
            className="bg-transparent text-white font-bold text-lg outline-none"
          />
          <span className={`text-[10px] font-mono uppercase tracking-widest font-black ${editingDeck?.cardIds.length === 20 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {editingDeck?.cardIds.length} / 20 CARDS
          </span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView("list")} className="px-3 py-1.5 bg-slate-700 text-white font-bold text-xs rounded-lg hover:bg-slate-600">Cancel</button>
          <button 
            onClick={handleSaveDeck} 
            className={`px-4 py-1.5 font-black text-xs uppercase tracking-wider rounded-lg flex items-center gap-1 shadow-md ${
              editingDeck?.cardIds.length === 20 && editingDeck?.energyTypes.length > 0
                ? 'bg-emerald-500 text-white hover:bg-emerald-400 shadow-emerald-500/20' 
                : 'bg-slate-600 text-slate-300 cursor-not-allowed'
            }`}
          >
            <Save size={14} /> Save
          </button>
        </div>
      </div>

      {/* Energy Zone Selector */}
      <div className="flex items-center gap-3 p-2 mb-2 bg-slate-900/80 rounded-xl border border-white/10">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Energy Zone (1-3):</span>
        <div className="flex flex-wrap gap-2">
          {ENERGY_TYPES.map(type => {
            const isSelected = editingDeck?.energyTypes.includes(type);
            return (
              <button
                key={type}
                onClick={() => {
                  if (!editingDeck) return;
                  if (isSelected) {
                    setEditingDeck({ ...editingDeck, energyTypes: editingDeck.energyTypes.filter(t => t !== type) });
                  } else if (editingDeck.energyTypes.length < 3) {
                    setEditingDeck({ ...editingDeck, energyTypes: [...editingDeck.energyTypes, type] });
                  }
                }}
                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all border ${
                  isSelected ? 'bg-sky-500/20 text-sky-400 border-sky-400/50' : 'bg-transparent text-slate-500 border-slate-700 hover:border-slate-500'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-1 gap-2 overflow-hidden">
        {/* Left: Card Pool */}
        <div className="flex-1 bg-slate-900 rounded-xl border border-white/5 p-2 overflow-y-auto custom-scrollbar flex flex-col">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">Your Collection</h3>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {ownedCards.map(card => {
              const owned = collection.collectedCards[card.id] || 0;
              const inDeck = editingDeck?.cardIds.filter(id => id === card.id).length || 0;
              const available = owned - inDeck;

              return (
                <div key={card.id} className="relative cursor-pointer group" onClick={() => handleAddCard(card)}>
                  <img src={card.images.small} alt={card.name} className={`w-full rounded-md shadow-sm transition-transform group-hover:scale-105 ${available === 0 ? 'opacity-30 grayscale' : ''}`} />
                  <div className="absolute top-1 right-1 bg-black/80 text-white text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-sm border border-white/20">
                    x{available}
                  </div>
                </div>
              );
            })}
            {ownedCards.length === 0 && (
              <div className="col-span-3 text-center py-10 text-slate-500 text-xs font-bold">
                No cards collected yet. Open some packs!
              </div>
            )}
          </div>
        </div>

        {/* Right: Deck List */}
        <div className="w-[140px] shrink-0 bg-slate-900 rounded-xl border border-white/5 p-2 overflow-y-auto custom-scrollbar flex flex-col gap-1.5">
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Deck List</h3>
          {editingDeck?.cardIds.map((id, index) => {
            const card = cardsById.get(id);
            if (!card) return null;
            return (
              <div key={`${id}-${index}`} className="relative cursor-pointer group" onClick={() => handleRemoveCard(index)}>
                <img src={card.images.small} alt={card.name} className="w-full rounded shadow-sm opacity-90 group-hover:opacity-100" />
                <div className="absolute inset-0 bg-rose-500/0 group-hover:bg-rose-500/40 rounded flex items-center justify-center transition-colors">
                  <X className="text-white opacity-0 group-hover:opacity-100 scale-50 group-hover:scale-100 transition-transform" size={32} />
                </div>
              </div>
            );
          })}
          {(!editingDeck || editingDeck.cardIds.length === 0) && (
            <div className="flex flex-col items-center justify-center py-10 text-slate-500 gap-2 opacity-50">
              <AlertCircle size={24} />
              <span className="text-[9px] font-bold uppercase text-center">Deck is Empty</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
