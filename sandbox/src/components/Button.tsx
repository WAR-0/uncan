import React from 'react';

interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onClick,
  variant = 'primary',
  disabled = false
}) => {
  const getClassName = () => {
    const base = 'px-4 py-2 rounded font-semibold';
    const variants = {
      primary: 'bg-blue-500 text-white hover:bg-blue-600',
      secondary: 'bg-gray-300 text-gray-700 hover:bg-gray-400',
      danger: 'bg-red-500 text-white hover:bg-red-600'
    };
    
    return `${base} ${variants[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`;
  };
  
  return (
    <button
      className={getClassName()}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );
};