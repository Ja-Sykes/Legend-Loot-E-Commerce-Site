import React from "react";
import { TbBrandMeta } from "react-icons/tb";
import { IoLogoInstagram } from "react-icons/io";
import { RiTwitterXLine } from "react-icons/ri";

const Topbar = () => {
  return (
    <div className="bg-rabbit-red text-white">
      <div className="container mx-auto flex justify-between items-center py-3 px-4">
        <div className="hidden md:flex items-center space-x-4">
          <a href="#" className="hover:text-gray-300">
            <TbBrandMeta className="h-5 w-5" />
          </a>
          <a href="#" className="hover:text-gray-300">
            <IoLogoInstagram className="h-5 w-5" />
          </a>
          <a href="#" className="hover:text-gray-300">
            <RiTwitterXLine className="h-4 w-4" />
          </a>
        </div>
        {/* Changed flex-grow to just grow */}
        <div className="text-sm text-center grow">
          <span>We ship worldwide - fast and reliable shipping!</span>
        </div>
        <div className="text-sm hidden md:block">
          <a href="1234567890" className="hover: text-gray-300">
            +1-(243)-555-2004
          </a>
        </div>
      </div>
    </div>
  );
};

export default Topbar;
